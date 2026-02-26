const deviceHandlers = require('./handlers/device-handlers');
const contractHandlers = require('./handlers/contract-handlers');
const tokenHandlers = require('./handlers/token-handlers');
const sendHandlers = require('./handlers/send-handlers');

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

async function handleCommand(command, args) {
  const handler = commandMap[command];
  if (!handler) {
    throw new Error(`Unknown command: ${command}`);
  }
  return await handler(args);
}

function startStdioListener() {
  let buffer = '';

  process.stdin.setEncoding('utf8');

  process.stdin.on('data', (chunk) => {
    buffer += chunk;

    let newlineIndex;
    while ((newlineIndex = buffer.indexOf('\n')) !== -1) {
      const line = buffer.slice(0, newlineIndex);
      buffer = buffer.slice(newlineIndex + 1);

      if (line.trim()) {
        handleStdioLine(line);
      }
    }
  });

  process.stdin.on('end', () => {
    if (buffer.trim()) {
      handleStdioLine(buffer);
    }
  });
}

async function handleStdioLine(line) {
  let request;
  try {
    request = JSON.parse(line);
  } catch (error) {
    const response = {
      id: null,
      success: false,
      error: 'Invalid JSON',
    };
    console.log(JSON.stringify(response));
    return;
  }

  const { id, command, args } = request;

  try {
    const result = await handleCommand(command, args || {});
    const response = {
      id,
      success: true,
      result,
    };
    console.log(JSON.stringify(response));
  } catch (error) {
    const response = {
      id,
      success: false,
      error: error.message,
    };
    console.log(JSON.stringify(response));
  }
}

module.exports = {
  startStdioListener,
  handleCommand,
};
