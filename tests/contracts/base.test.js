const Contract = require('../../src/contracts/base');

describe('Contract', () => {
  describe('abstract methods', () => {
    it('should throw error when evaluate is not implemented', () => {
      const contract = new TestableContract({});
      expect(() => contract.evaluate({ action: 'test' })).toThrow('evaluate must be implemented');
    });

    it('should throw error when serialize is not implemented', () => {
      const contract = new TestableContract({});
      expect(() => contract.serialize()).toThrow('serialize must be implemented');
    });

    it('should throw error when deserialize is not implemented', () => {
      expect(() => TestableContract.deserialize({})).toThrow('deserialize must be implemented');
    });
  });

  describe('constructor', () => {
    it('should store options', () => {
      const options = { foo: 'bar' };
      const contract = new TestableContract(options);
      expect(contract.options).toEqual(options);
    });
  });

  describe('type', () => {
    it('should have a static type property', () => {
      expect(TestableContract.type).toBeDefined();
    });
  });
});

class TestableContract extends Contract {
  static type = 'test';

  evaluate(context) {
    super.evaluate(context);
  }

  serialize() {
    super.serialize();
  }

  static deserialize(json) {
    super.deserialize(json);
  }
}
