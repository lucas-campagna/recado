const crypto = require('crypto');
const ContractRegistry = require('./contracts');

class TokenManager {
  constructor(config) {
    if (config.storage) {
      this.storage = config.storage;
    } else {
      const S3Storage = require('./storage/s3-storage');
      this.storage = new S3Storage(config);
    }
    this.tokenPrefix = 'rc_';
  }

  generateSecret() {
    const randomBytes = crypto.randomBytes(16).toString('hex');
    return `${this.tokenPrefix}${randomBytes}`;
  }

  async create(clientId, contractIds = []) {
    const MAX_RETRIES = 10;
    let secret;
    let exists = true;
    let retries = 0;

    while (exists && retries < MAX_RETRIES) {
      secret = this.generateSecret();
      const key = `tokens/${clientId}/${secret}`;
      exists = await this.storage.exists(key);
      retries++;
    }

    if (exists) {
      throw new Error('Could not generate unique token secret');
    }

    const tokenData = {
      secret,
      clientId,
      contractIds,
      revoked: false,
      createdAt: new Date().toISOString(),
    };

    const key = `tokens/${clientId}/${secret}`;
    await this.storage.put(key, tokenData);

    return {
      secret,
      clientId,
      contractIds,
      createdAt: tokenData.createdAt,
    };
  }

  async validate(secret) {
    const listResult = await this.storage.list('tokens/');
    const matchingKey = listResult.find((key) => key.endsWith(`/${secret}`));

    if (!matchingKey) {
      return null;
    }

    const tokenData = await this.storage.get(matchingKey);
    if (!tokenData || tokenData.revoked) {
      return null;
    }

    const contracts = await Promise.all(
      tokenData.contractIds.map(async (contractId) => {
        const contractData = await this.storage.get(`contracts/${contractId}.json`);
        if (!contractData) return null;
        return ContractRegistry.deserialize(contractData);
      })
    );

    return {
      clientId: tokenData.clientId,
      contractIds: tokenData.contractIds,
      contracts: contracts.filter(Boolean),
      createdAt: tokenData.createdAt,
    };
  }

  evaluateContracts(contracts, context) {
    if (!contracts || contracts.length === 0) {
      return { allowed: false, reasons: ['No contracts attached'] };
    }

    const results = contracts.map((contract) => ({
      contract: contract.constructor.type,
      allowed: contract.evaluate(context),
    }));

    const allAllowed = results.every((r) => r.allowed);
    const denied = results.filter((r) => !r.allowed);

    return {
      allowed: allAllowed,
      results: results,
      reasons: denied.map((r) => `Denied by ${r.contract} contract`),
    };
  }

  async revoke(secret) {
    const listResult = await this.storage.list('tokens/');
    const matchingKey = listResult.find((key) => key.endsWith(`/${secret}`));

    if (!matchingKey) {
      throw new Error('Token not found');
    }

    const tokenData = await this.storage.get(matchingKey);
    tokenData.revoked = true;
    await this.storage.put(matchingKey, tokenData);
  }

  async list(clientId) {
    const keys = await this.storage.list(`tokens/${clientId}/`);
    const tokens = await Promise.all(
      keys.map(async (key) => {
        const tokenData = await this.storage.get(key);
        return {
          secret: tokenData.secret,
          clientId: tokenData.clientId,
          contractIds: tokenData.contractIds,
          revoked: tokenData.revoked,
          createdAt: tokenData.createdAt,
        };
      })
    );
    return tokens;
  }

  async delete(secret) {
    const listResult = await this.storage.list('tokens/');
    const matchingKey = listResult.find((key) => key.endsWith(`/${secret}`));

    if (!matchingKey) {
      throw new Error('Token not found');
    }

    await this.storage.delete(matchingKey);
  }
}

module.exports = TokenManager;
