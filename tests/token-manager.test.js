const TokenManager = require('../src/token-manager');
const ContractRegistry = require('../src/contracts');
const PermissionContract = require('../src/contracts/permission');
const TimeBoundContract = require('../src/contracts/time-bound');

describe('TokenManager', () => {
  let tokenManager;
  let mockStorage;

  beforeEach(() => {
    jest.clearAllMocks();
    ContractRegistry._registry = {};
    ContractRegistry.register('permission', PermissionContract);
    ContractRegistry.register('time-bound', TimeBoundContract);

    mockStorage = {
      get: jest.fn(),
      put: jest.fn(),
      delete: jest.fn(),
      list: jest.fn(),
      exists: jest.fn(),
    };

    tokenManager = new TokenManager({
      storage: mockStorage,
    });
  });

  describe('create', () => {
    it('should create token with secret', async () => {
      mockStorage.exists.mockResolvedValue(false);

      const result = await tokenManager.create('client-123', ['perm-1']);

      expect(result.secret).toMatch(/^rc_[a-zA-Z0-9]+$/);
      expect(result.clientId).toBe('client-123');
    });

    it('should store token metadata in S3', async () => {
      mockStorage.exists.mockResolvedValue(false);

      await tokenManager.create('client-123', ['contract-1']);

      expect(mockStorage.put).toHaveBeenCalledWith(
        expect.stringMatching(/^tokens\/client-123\/rc_/),
        expect.objectContaining({
          clientId: 'client-123',
          contractIds: ['contract-1'],
          revoked: false,
          createdAt: expect.any(String),
        })
      );
    });

    it('should throw error if secret already exists', async () => {
      mockStorage.exists.mockResolvedValue(true);

      await expect(tokenManager.create('client-123', [])).rejects.toThrow(
        'Could not generate unique token secret'
      );
    });
  });

  describe('validate', () => {
    it('should return null for non-existent token', async () => {
      mockStorage.list.mockResolvedValue([]);
      mockStorage.get.mockResolvedValue(null);

      const result = await tokenManager.validate('invalid-token');
      expect(result).toBeNull();
    });

    it('should return null for revoked token', async () => {
      mockStorage.list.mockResolvedValue(['tokens/client-123/rc_valid']);
      mockStorage.get.mockResolvedValue({
        secret: 'rc_valid',
        clientId: 'client-123',
        contractIds: ['contract-1'],
        revoked: true,
      });

      const result = await tokenManager.validate('rc_valid');
      expect(result).toBeNull();
    });

    it('should return token data for valid token', async () => {
      mockStorage.list.mockResolvedValue(['tokens/client-123/rc_valid']);
      mockStorage.get
        .mockResolvedValueOnce({
          secret: 'rc_valid',
          clientId: 'client-123',
          contractIds: ['contract-1'],
          revoked: false,
          createdAt: new Date().toISOString(),
        })
        .mockResolvedValueOnce({
          type: 'permission',
          permissions: { sendMessage: true },
        });

      const result = await tokenManager.validate('rc_valid');
      expect(result.clientId).toBe('client-123');
    });

    it('should evaluate contracts', async () => {
      mockStorage.list.mockResolvedValue(['tokens/client-123/rc_valid']);
      mockStorage.get
        .mockResolvedValueOnce({
          secret: 'rc_valid',
          clientId: 'client-123',
          contractIds: ['contract-1'],
          revoked: false,
        })
        .mockResolvedValueOnce({
          type: 'permission',
          permissions: { sendMessage: true },
        });

      const result = await tokenManager.validate('rc_valid');
      const evaluation = tokenManager.evaluateContracts(result.contracts, { action: 'sendMessage' });
      expect(evaluation.allowed).toBe(true);
    });
  });

  describe('evaluateContracts', () => {
    it('should return allowed when all contracts allow', () => {
      const contracts = [
        new PermissionContract({ sendMessage: true }),
        new TimeBoundContract({ validFrom: new Date('2020-01-01'), validUntil: new Date('2030-01-01') }),
      ];

      const result = tokenManager.evaluateContracts(contracts, { action: 'sendMessage' });
      expect(result.allowed).toBe(true);
    });

    it('should return not allowed when any contract denies', () => {
      const contracts = [
        new PermissionContract({ sendMessage: false }),
        new TimeBoundContract({ validFrom: new Date('2020-01-01'), validUntil: new Date('2030-01-01') }),
      ];

      const result = tokenManager.evaluateContracts(contracts, { action: 'sendMessage' });
      expect(result.allowed).toBe(false);
    });
  });

  describe('revoke', () => {
    it('should mark token as revoked', async () => {
      mockStorage.list.mockResolvedValue(['tokens/client-123/rc_valid']);
      mockStorage.get.mockResolvedValue({
        secret: 'rc_valid',
        clientId: 'client-123',
        contractIds: [],
        revoked: false,
      });

      await tokenManager.revoke('rc_valid');

      expect(mockStorage.put).toHaveBeenCalledWith(
        expect.stringContaining('tokens/client-123'),
        expect.objectContaining({ revoked: true })
      );
    });

    it('should throw error for non-existent token', async () => {
      mockStorage.list.mockResolvedValue([]);

      await expect(tokenManager.revoke('invalid')).rejects.toThrow('Token not found');
    });
  });

  describe('list', () => {
    it('should list all tokens for client', async () => {
      mockStorage.list.mockResolvedValue([
        'tokens/client-123/rc_token1',
        'tokens/client-123/rc_token2',
      ]);
      mockStorage.get
        .mockResolvedValueOnce({ secret: 'rc_token1', revoked: false, contractIds: [] })
        .mockResolvedValueOnce({ secret: 'rc_token2', revoked: true, contractIds: [] });

      const result = await tokenManager.list('client-123');

      expect(result).toHaveLength(2);
      expect(result[0].secret).toBe('rc_token1');
      expect(result[1].secret).toBe('rc_token2');
    });
  });

  describe('delete', () => {
    it('should delete token from storage', async () => {
      mockStorage.list.mockResolvedValue(['tokens/client-123/rc_valid']);
      mockStorage.get.mockResolvedValue({
        secret: 'rc_valid',
        clientId: 'client-123',
        contractIds: [],
      });

      await tokenManager.delete('rc_valid');

      expect(mockStorage.delete).toHaveBeenCalledWith('tokens/client-123/rc_valid');
    });
  });
});
