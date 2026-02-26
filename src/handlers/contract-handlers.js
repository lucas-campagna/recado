const TokenManager = require('../token-manager');
const ContractRegistry = require('../contracts');
const PermissionContract = require('../contracts/permission');
const TimeBoundContract = require('../contracts/time-bound');

try {
  ContractRegistry.register('permission', PermissionContract);
} catch (e) {}
try {
  ContractRegistry.register('time-bound', TimeBoundContract);
} catch (e) {}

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

let tokenManager = null;

function getTokenManager() {
  if (!tokenManager) {
    tokenManager = new TokenManager(getConfig());
  }
  return tokenManager;
}

async function listContracts() {
  const types = ContractRegistry.list();
  return { types };
}

async function createContract(options) {
  const manager = getTokenManager();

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
      throw new Error('--valid-from and --valid-until are required for time-bound contract');
    }
    contract = new TimeBoundContract({
      validFrom: options.validFrom,
      validUntil: options.validUntil,
    });
  } else {
    throw new Error(`Unknown contract type: ${options.type}`);
  }

  await manager.storage.put(`contracts/${contractId}.json`, contract.serialize());

  return {
    contractId,
    type: options.type,
    message: `Contract created: ${contractId}`,
  };
}

async function deleteContract(contractId) {
  const manager = getTokenManager();
  await manager.storage.delete(`contracts/${contractId}.json`);
  return { message: `Contract deleted: ${contractId}` };
}

module.exports = {
  listContracts,
  createContract,
  deleteContract,
};
