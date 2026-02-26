#!/usr/bin/env node

const { Command } = require('commander');
const qrcode = require('qrcode-terminal');
require('dotenv').config();

const DeviceManager = require('./device-manager');
const TokenManager = require('./token-manager');
const ContractRegistry = require('./contracts');
const PermissionContract = require('./contracts/permission');
const TimeBoundContract = require('./contracts/time-bound');

ContractRegistry.register('permission', PermissionContract);
ContractRegistry.register('time-bound', TimeBoundContract);

const program = new Command();

const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  dim: '\x1b[2m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
};

function color(colorName, text) {
  return `${colors[colorName]}${text}${colors.reset}`;
}

function getConfig() {
  return {
    region: process.env.AWS_REGION,
    credentials: {
      accessKeyId: process.env.AWS_ACCESS_KEY_ID,
      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    },
    bucketName: process.env.BUCKET_NAME,
  };
}

function logSuccess(message) {
  console.log(color('green', '✓'), message);
}

function logError(message) {
  console.error(color('red', '✗'), message);
}

function logInfo(message) {
  console.log(color('cyan', 'ℹ'), message);
}

function logWarning(message) {
  console.log(color('yellow', '⚠'), message);
}

program.name('recado').description('WhatsApp messaging CLI');

program
  .option('--server', 'Start server mode (REST + WebSocket)')
  .option('--stdio', 'Start server with STDIO input only')
  .option('--port <port>', 'HTTP server port', '3000')
  .option('--host <host>', 'Bind address', '0.0.0.0');

const serverMode = process.argv.includes('--server');

if (serverMode) {
  const { startServer } = require('./server');
  const { startStdioListener } = require('./stdio');

  const stdioMode = process.argv.includes('--stdio');
  
  let port = 3000;
  let host = '0.0.0.0';
  
  const portIndex = process.argv.indexOf('--port');
  if (portIndex !== -1 && process.argv[portIndex + 1]) {
    port = parseInt(process.argv[portIndex + 1], 10);
  }
  
  const hostIndex = process.argv.indexOf('--host');
  if (hostIndex !== -1 && process.argv[hostIndex + 1]) {
    host = process.argv[hostIndex + 1];
  }

  if (stdioMode) {
    startStdioListener();
  } else {
    startServer({
      port,
      host,
    });
  }
} else {
  program
    .command('pair')
    .description('Connect a new WhatsApp device')
    .argument('<clientId>', 'Unique identifier for the device')
    .action(async (clientId) => {
      const config = getConfig();
      const manager = new DeviceManager(config);

      manager.on('qr', ({ qr }) => {
        console.log('\nScan this QR code with your phone:\n');
        qrcode.generate(qr, { small: true });
      });

      manager.on('pairingCode', ({ clientId, pairingCode, expiresAt }) => {
        if (pairingCode) {
          console.log(color('green', '\nPairing code:'), color('bright', pairingCode));
          console.log(color('dim', `Expires at: ${expiresAt}`));
        } else {
          console.log(color('yellow', '\nUse QR code shown above to connect'));
        }
      });

      manager.on('authenticated', () => {
        logSuccess(`Device ${clientId} authenticated`);
      });

      manager.on('deviceConnected', async () => {
        logSuccess(`Device ${clientId} connected`);
        await manager.disconnect(clientId);
        process.exit(0);
      });

      manager.on('authFailure', ({ error }) => {
        logError(`Authentication failed: ${error}`);
        process.exit(1);
      });

      try {
        const result = await manager.pair(clientId);
        console.log(color('bright', '\nDevice is pairing in background...'));
        console.log(color('dim', 'Session will be saved automatically after authentication.'));
        process.exit(0);
      } catch (error) {
        logError(error.message);
        process.exit(1);
      }
    });

  program
    .command('disconnect')
    .description('Disconnect a WhatsApp device')
    .argument('<clientId>', 'Device identifier')
    .action(async (clientId) => {
      const config = getConfig();
      const manager = new DeviceManager(config);

      try {
        await manager.disconnect(clientId);
        logSuccess(`Device ${clientId} disconnected`);
      } catch (error) {
        logError(error.message);
        process.exit(1);
      }
    });

  program
    .command('status')
    .description('Check device connection status')
    .argument('[clientId]', 'Device identifier (omit for all devices)')
    .action(async (clientId) => {
      const config = getConfig();
      const manager = new DeviceManager(config);

      if (clientId) {
        try {
          const status = await manager.getStatus(clientId);
          printStatus(status);
        } catch (error) {
          logError(error.message);
          process.exit(1);
        }
      } else {
        const keys = await manager.storage.list('sessions/');
        const clientIds = [...new Set(keys.map(k => k.split('/')[1]))];

        if (clientIds.length === 0) {
          logInfo('No devices found');
          return;
        }

        for (const id of clientIds) {
          const status = await manager.getStatus(id);
          printStatus(status);
        }
      }
    });

  function printStatus(status) {
    const stateColor = status.state === 'connected' ? 'green' : status.state === 'connecting' ? 'yellow' : 'red';
    console.log(`\n${color('bright', status.clientId)}: ${color(stateColor, status.state)}`);
    if (status.phone) {
      console.log(`  Phone: ${status.phone}`);
    }
  }

  const contractCmd = program.command('contract').description('Manage contracts');

  contractCmd
    .command('list')
    .description('List available contract types')
    .action(() => {
      const types = ContractRegistry.list();
      console.log(color('bright', '\nAvailable contract types:'));
      types.forEach((type) => {
        console.log(`  - ${type}`);
      });
    });

  contractCmd
    .command('create')
    .description('Create a new contract')
    .requiredOption('-t, --type <type>', 'Contract type (permission, time-bound)')
    .option('--send-message', 'Allow sending messages (permission contract)')
    .option('--read-messages', 'Allow reading messages (permission contract)')
    .option('--read-contacts', 'Allow reading contacts (permission contract)')
    .option('--read-groups', 'Allow reading groups (permission contract)')
    .option('--read-status', 'Allow reading status (permission contract)')
    .option('--manage-device', 'Allow device management (permission contract)')
    .option('--valid-from <date>', 'Valid from date (ISO 8601)')
    .option('--valid-until <date>', 'Valid until date (ISO 8601)')
    .action(async (options) => {
      const config = getConfig();
      const manager = new TokenManager(config);

      let contract;
      const contractId = `${options.type}_${Date.now()}`;

      if (options.type === 'permission') {
        const permissions = {
          sendMessage: !!options.sendMessage,
          readMessages: !!options.readMessages,
          readContacts: !!options.readContacts,
          readGroups: !!options.readGroups,
          readStatus: !!options.readStatus,
          manageDevice: !!options.manageDevice,
        };
        contract = new PermissionContract(permissions);
      } else if (options.type === 'time-bound') {
        if (!options.validFrom || !options.validUntil) {
          logError('--valid-from and --valid-until are required for time-bound contract');
          process.exit(1);
        }
        contract = new TimeBoundContract({
          validFrom: options.validFrom,
          validUntil: options.validUntil,
        });
      } else {
        logError(`Unknown contract type: ${options.type}`);
        process.exit(1);
      }

      try {
        await manager.storage.put(`contracts/${contractId}.json`, contract.serialize());
        logSuccess(`Contract created: ${contractId}`);
        console.log(color('dim', `  Type: ${options.type}`));
      } catch (error) {
        logError(error.message);
        process.exit(1);
      }
    });

  contractCmd
    .command('delete')
    .description('Delete a contract')
    .argument('<contractId>', 'Contract ID')
    .action(async (contractId) => {
      const config = getConfig();
      const manager = new TokenManager(config);

      try {
        await manager.storage.delete(`contracts/${contractId}.json`);
        logSuccess(`Contract deleted: ${contractId}`);
      } catch (error) {
        logError(error.message);
        process.exit(1);
      }
    });

  const tokenCmd = program.command('token').description('Manage tokens');

  tokenCmd
    .command('create')
    .description('Create a new token')
    .argument('<clientId>', 'Client identifier')
    .option('-c, --contracts <ids...>', 'Contract IDs to attach')
    .action(async (clientId, options) => {
      const config = getConfig();
      const manager = new TokenManager(config);

      try {
        const token = await manager.create(clientId, options.contracts || []);
        logSuccess(`Token created: ${token.secret}`);
        console.log(color('dim', `  Client: ${token.clientId}`));
        console.log(color('dim', `  Contracts: ${token.contractIds.join(', ') || 'none'}`));
        console.log(color('dim', `  Created: ${token.createdAt}`));
      } catch (error) {
        logError(error.message);
        process.exit(1);
      }
    });

  tokenCmd
    .command('list')
    .description('List tokens for a client')
    .argument('<clientId>', 'Client identifier')
    .action(async (clientId) => {
      const config = getConfig();
      const manager = new TokenManager(config);

      try {
        const tokens = await manager.list(clientId);

        if (tokens.length === 0) {
          logInfo('No tokens found');
          return;
        }

        console.log(color('bright', `\nTokens for ${clientId}:`));
        tokens.forEach((token) => {
          const statusColor = token.revoked ? 'red' : 'green';
          console.log(`\n  ${color('bright', token.secret)}`);
          console.log(`    Contracts: ${token.contractIds.join(', ') || 'none'}`);
          console.log(`    Revoked: ${color(statusColor, token.revoked)}`);
          console.log(`    Created: ${color('dim', token.createdAt)}`);
        });
      } catch (error) {
        logError(error.message);
        process.exit(1);
      }
    });

  tokenCmd
    .command('validate')
    .description('Validate a token')
    .argument('<secret>', 'Token secret')
    .action(async (secret) => {
      const config = getConfig();
      const manager = new TokenManager(config);

      try {
        const result = await manager.validate(secret);

        if (!result) {
          logError('Token is invalid or revoked');
          process.exit(1);
        }

        logSuccess('Token is valid');
        console.log(color('dim', `  Client: ${result.clientId}`));
        console.log(color('dim', `  Contracts: ${result.contractIds.join(', ') || 'none'}`));
        console.log(color('dim', `  Created: ${result.createdAt}`));

        const context = { action: 'sendMessage' };
        const evaluation = manager.evaluateContracts(result.contracts, context);
        console.log(`\n  Contract evaluation for "${context.action}":`);
        evaluation.results.forEach((r) => {
          const statusColor = r.allowed ? 'green' : 'red';
          console.log(`    ${r.contract}: ${color(statusColor, r.allowed ? 'allowed' : 'denied')}`);
        });

        if (!evaluation.allowed) {
          console.log(color('dim', `  Reasons: ${evaluation.reasons.join(', ')}`));
        }
      } catch (error) {
        logError(error.message);
        process.exit(1);
      }
    });

  tokenCmd
    .command('revoke')
    .description('Revoke a token')
    .argument('<secret>', 'Token secret')
    .action(async (secret) => {
      const config = getConfig();
      const manager = new TokenManager(config);

      try {
        await manager.revoke(secret);
        logSuccess(`Token revoked: ${secret}`);
      } catch (error) {
        logError(error.message);
        process.exit(1);
      }
    });

  tokenCmd
    .command('delete')
    .description('Delete a token')
    .argument('<secret>', 'Token secret')
    .action(async (secret) => {
      const config = getConfig();
      const manager = new TokenManager(config);

      try {
        await manager.delete(secret);
        logSuccess(`Token deleted: ${secret}`);
      } catch (error) {
        logError(error.message);
        process.exit(1);
      }
    });

  program
    .command('send')
    .description('Send a message using a token')
    .argument('<phone>', 'Phone number (e.g., +1234567890)')
    .argument('<message>', 'Message to send')
    .requiredOption('-t, --token <secret>', 'Token secret for authentication')
    .action(async (phone, message, options) => {
      const config = getConfig();
      const tokenManager = new TokenManager(config);
      const deviceManager = new DeviceManager(config);

      try {
        logInfo('Validating token...');
        const validation = await tokenManager.validate(options.token);

        if (!validation) {
          logError('Token is invalid or revoked');
          process.exit(1);
        }

        const context = { action: 'sendMessage', chatId: phone };
        const evaluation = tokenManager.evaluateContracts(validation.contracts, context);

        if (!evaluation.allowed) {
          logError(`Permission denied: ${evaluation.reasons.join(', ')}`);
          process.exit(1);
        }

        logSuccess('Token validated, sending message...');

        const clientId = validation.clientId;
        let client = deviceManager.getClient(clientId);

        if (!client || !client.info?.wid) {
          logInfo('Connecting to device...');
          await deviceManager.pair(clientId);
          client = deviceManager.getClient(clientId);

          await new Promise((resolve) => {
            client.once('ready', resolve);
            setTimeout(resolve, 30000);
          });
        }

        await client.sendMessage(phone, message);
        logSuccess(`Message sent to ${phone}`);
      } catch (error) {
        logError(error.message);
        process.exit(1);
      }
    });

  program.parse();
}
