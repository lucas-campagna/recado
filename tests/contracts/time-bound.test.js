const TimeBoundContract = require('../../src/contracts/time-bound');

describe('TimeBoundContract', () => {
  describe('constructor', () => {
    it('should store validFrom and validUntil', () => {
      const validFrom = new Date('2024-01-01');
      const validUntil = new Date('2024-12-31');
      const contract = new TimeBoundContract({ validFrom, validUntil });
      expect(contract.validFrom).toEqual(validFrom);
      expect(contract.validUntil).toEqual(validUntil);
    });

    it('should handle string dates', () => {
      const contract = new TimeBoundContract({
        validFrom: '2024-01-01',
        validUntil: '2024-12-31',
      });
      expect(contract.validFrom).toBeInstanceOf(Date);
      expect(contract.validUntil).toBeInstanceOf(Date);
    });
  });

  describe('evaluate', () => {
    it('should return true when within valid period', () => {
      const contract = new TimeBoundContract({
        validFrom: new Date('2020-01-01'),
        validUntil: new Date('2030-12-31'),
      });
      const result = contract.evaluate({ action: 'sendMessage' });
      expect(result).toBe(true);
    });

    it('should return false when before validFrom', () => {
      const contract = new TimeBoundContract({
        validFrom: new Date('2030-01-01'),
        validUntil: new Date('2030-12-31'),
      });
      const result = contract.evaluate({ action: 'sendMessage' });
      expect(result).toBe(false);
    });

    it('should return false when after validUntil', () => {
      const contract = new TimeBoundContract({
        validFrom: new Date('2020-01-01'),
        validUntil: new Date('2020-12-31'),
      });
      const result = contract.evaluate({ action: 'sendMessage' });
      expect(result).toBe(false);
    });

    it('should return true at exact validFrom boundary', () => {
      const now = new Date();
      const contract = new TimeBoundContract({
        validFrom: now,
        validUntil: new Date('2030-12-31'),
      });
      const result = contract.evaluate({ action: 'sendMessage' });
      expect(result).toBe(true);
    });

    it('should return true at exact validUntil boundary', () => {
      const now = new Date();
      const contract = new TimeBoundContract({
        validFrom: new Date('2020-01-01'),
        validUntil: now,
      });
      const result = contract.evaluate({ action: 'sendMessage' });
      expect(result).toBe(true);
    });

    it('should ignore action parameter', () => {
      const contract = new TimeBoundContract({
        validFrom: new Date('2020-01-01'),
        validUntil: new Date('2030-12-31'),
      });
      const result = contract.evaluate({ action: 'anyAction' });
      expect(result).toBe(true);
    });
  });

  describe('serialize', () => {
    it('should serialize contract to JSON', () => {
      const validFrom = new Date('2024-01-01');
      const validUntil = new Date('2024-12-31');
      const contract = new TimeBoundContract({ validFrom, validUntil });
      const json = contract.serialize();
      expect(json.type).toBe('time-bound');
      expect(json.validFrom).toBe(validFrom.toISOString());
      expect(json.validUntil).toBe(validUntil.toISOString());
    });
  });

  describe('deserialize', () => {
    it('should deserialize from JSON', () => {
      const json = {
        type: 'time-bound',
        validFrom: '2024-01-01T00:00:00.000Z',
        validUntil: '2024-12-31T23:59:59.999Z',
      };
      const contract = TimeBoundContract.deserialize(json);
      expect(contract.validFrom.toISOString()).toBe(json.validFrom);
      expect(contract.validUntil.toISOString()).toBe(json.validUntil);
    });

    it('should throw error for invalid JSON', () => {
      expect(() => TimeBoundContract.deserialize({ type: 'invalid' })).toThrow();
    });
  });

  describe('static type', () => {
    it('should have type "time-bound"', () => {
      expect(TimeBoundContract.type).toBe('time-bound');
    });
  });
});
