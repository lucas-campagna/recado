const ContractRegistry = require('../../src/contracts');
const PermissionContract = require('../../src/contracts/permission');
const TimeBoundContract = require('../../src/contracts/time-bound');

describe('ContractRegistry', () => {
  beforeEach(() => {
    ContractRegistry._registry = {};
  });

  describe('register', () => {
    it('should register a contract class', () => {
      ContractRegistry.register('custom', CustomContract);
      expect(ContractRegistry.get('custom')).toBe(CustomContract);
    });

    it('should throw error when registering duplicate type', () => {
      ContractRegistry.register('permission', PermissionContract);
      expect(() => ContractRegistry.register('permission', PermissionContract)).toThrow(
        'Contract type "permission" is already registered'
      );
    });
  });

  describe('get', () => {
    it('should return registered contract class', () => {
      ContractRegistry.register('permission', PermissionContract);
      const ContractClass = ContractRegistry.get('permission');
      expect(ContractClass).toBe(PermissionContract);
    });

    it('should throw error for unregistered type', () => {
      expect(() => ContractRegistry.get('unregistered')).toThrow(
        'Contract type "unregistered" is not registered'
      );
    });
  });

  describe('deserialize', () => {
    it('should deserialize permission contract', () => {
      ContractRegistry.register('permission', PermissionContract);
      const json = { type: 'permission', permissions: { sendMessage: true } };
      const contract = ContractRegistry.deserialize(json);
      expect(contract).toBeInstanceOf(PermissionContract);
      expect(contract.permissions.sendMessage).toBe(true);
    });

    it('should deserialize time-bound contract', () => {
      ContractRegistry.register('time-bound', TimeBoundContract);
      const json = {
        type: 'time-bound',
        validFrom: '2024-01-01',
        validUntil: '2024-12-31',
      };
      const contract = ContractRegistry.deserialize(json);
      expect(contract).toBeInstanceOf(TimeBoundContract);
    });

    it('should throw error for unregistered type', () => {
      expect(() => ContractRegistry.deserialize({ type: 'unknown' })).toThrow(
        'Contract type "unknown" is not registered'
      );
    });
  });

  describe('list', () => {
    it('should list all registered types', () => {
      ContractRegistry.register('permission', PermissionContract);
      ContractRegistry.register('time-bound', TimeBoundContract);
      const types = ContractRegistry.list();
      expect(types).toContain('permission');
      expect(types).toContain('time-bound');
    });
  });
});

class CustomContract {
  static type = 'custom';
  constructor(options) {
    this.options = options;
  }
  evaluate() {
    return true;
  }
  serialize() {
    return { type: 'custom', ...this.options };
  }
  static deserialize(json) {
    return new CustomContract(json);
  }
}
