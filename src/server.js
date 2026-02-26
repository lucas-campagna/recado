const express = require('express');
const { WebSocketServer } = require('ws');
const http = require('http');
const EventEmitter = require('events');

const deviceHandlers = require('./handlers/device-handlers');
const contractHandlers = require('./handlers/contract-handlers');
const tokenHandlers = require('./handlers/token-handlers');
const sendHandlers = require('./handlers/send-handlers');

const eventEmitter = new EventEmitter();
deviceHandlers.setEventEmitter(eventEmitter);

const commandMap = {
  pair: async (args) => {
    return await deviceHandlers.pair(args.clientId);
  },
  disconnect: async (args) => {
    return await deviceHandlers.disconnect(args.clientId);
  },
  status: async (args) => {
    return await deviceHandlers.status(args.clientId);
  },
  'contract list': async () => {
    return await contractHandlers.listContracts();
  },
  'contract create': async (args) => {
    return await contractHandlers.createContract(args);
  },
  'contract delete': async (args) => {
    return await contractHandlers.deleteContract(args.contractId);
  },
  'token create': async (args) => {
    return await tokenHandlers.createToken(args.clientId, args.contracts);
  },
  'token list': async (args) => {
    return await tokenHandlers.listTokens(args.clientId);
  },
  'token validate': async (args) => {
    return await tokenHandlers.validateToken(args.secret);
  },
  'token revoke': async (args) => {
    return await tokenHandlers.revokeToken(args.secret);
  },
  'token delete': async (args) => {
    return await tokenHandlers.deleteToken(args.secret);
  },
  send: async (args) => {
    return await sendHandlers.sendMessage(args.phone, args.message, args.token);
  },
};

async function executeCommand(command, args) {
  const handler = commandMap[command];
  if (!handler) {
    throw new Error(`Unknown command: ${command}`);
  }
  return await handler(args);
}

function createApp() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (req, res) => {
    res.json({
      status: 'ok',
      uptime: process.uptime(),
      version: require('../package.json').version,
    });
  });

  app.post('/api/execute', async (req, res) => {
    const { command, args } = req.body;

    if (!command) {
      return res.status(400).json({
        success: false,
        error: 'Missing command',
      });
    }

    try {
      const result = await executeCommand(command, args || {});
      res.json({
        success: true,
        result,
      });
    } catch (error) {
      res.status(400).json({
        success: false,
        error: error.message,
      });
    }
  });

  return app;
}

function startWebSocketServer(server) {
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    ws.on('error', (error) => {
      console.error('WebSocket error:', error);
    });
  });

  const sendEvent = (event, data) => {
    const message = JSON.stringify({
      type: 'event',
      event,
      data,
    });
    wss.clients.forEach((client) => {
      if (client.readyState === 1) {
        client.send(message);
      }
    });
  };

  eventEmitter.on('qr', (data) => sendEvent('qr', data));
  eventEmitter.on('pairingCode', (data) => sendEvent('pairingCode', data));
  eventEmitter.on('authenticated', (data) => sendEvent('authenticated', data));
  eventEmitter.on('deviceConnected', (data) => sendEvent('deviceConnected', data));
  eventEmitter.on('deviceDisconnected', (data) => sendEvent('deviceDisconnected', data));
  eventEmitter.on('authFailure', (data) => sendEvent('authFailure', data));

  return wss;
}

function startServer(options = {}) {
  const port = options.port || process.env.PORT || 3000;
  const host = options.host || process.env.HOST || '0.0.0.0';

  const app = createApp();
  const server = http.createServer(app);

  if (!options.stdio) {
    startWebSocketServer(server);
  }

  server.listen(port, host, () => {
    console.log(`Recado server running on http://${host}:${port}`);
  });

  const shutdown = async () => {
    console.log('Shutting down...');
    server.close();
    const dm = deviceHandlers.getDeviceManager();
    for (const [clientId, client] of dm.clients) {
      try {
        await client.logout();
      } catch (e) {}
    }
    process.exit(0);
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);

  return { app, server };
}

module.exports = {
  startServer,
  executeCommand,
};
