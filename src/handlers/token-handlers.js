const TokenManager = require('../token-manager');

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

async function createToken(clientId, contracts) {
  const manager = getTokenManager();
  const token = await manager.create(clientId, contracts || []);
  return {
    secret: token.secret,
    clientId: token.clientId,
    contractIds: token.contractIds,
    createdAt: token.createdAt,
  };
}

async function listTokens(clientId) {
  const manager = getTokenManager();
  const tokens = await manager.list(clientId);
  return { tokens };
}

async function validateToken(secret) {
  const manager = getTokenManager();
  const result = await manager.validate(secret);

  if (!result) {
    return null;
  }

  const context = { action: 'sendMessage' };
  const evaluation = manager.evaluateContracts(result.contracts, context);

  return {
    clientId: result.clientId,
    contractIds: result.contractIds,
    contracts: result.contracts.map(c => c.constructor.type),
    createdAt: result.createdAt,
    evaluation: {
      allowed: evaluation.allowed,
      results: evaluation.results,
      reasons: evaluation.reasons,
    },
  };
}

async function revokeToken(secret) {
  const manager = getTokenManager();
  await manager.revoke(secret);
  return { message: `Token revoked: ${secret}` };
}

async function deleteToken(secret) {
  const manager = getTokenManager();
  await manager.delete(secret);
  return { message: `Token deleted: ${secret}` };
}

module.exports = {
  createToken,
  listTokens,
  validateToken,
  revokeToken,
  deleteToken,
};
