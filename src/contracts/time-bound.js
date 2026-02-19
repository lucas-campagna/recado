const Contract = require('./base');

class TimeBoundContract extends Contract {
  static type = 'time-bound';

  constructor(options = {}) {
    super(options);
    this.validFrom = options.validFrom instanceof Date 
      ? options.validFrom 
      : new Date(options.validFrom);
    this.validUntil = options.validUntil instanceof Date 
      ? options.validUntil 
      : new Date(options.validUntil);
  }

  evaluate(context) {
    const now = new Date();
    return now >= this.validFrom && now <= this.validUntil;
  }

  serialize() {
    return {
      type: TimeBoundContract.type,
      validFrom: this.validFrom.toISOString(),
      validUntil: this.validUntil.toISOString(),
    };
  }

  static deserialize(json) {
    if (json.type !== TimeBoundContract.type) {
      throw new Error(`Invalid contract type: ${json.type}`);
    }
    return new TimeBoundContract({
      validFrom: json.validFrom,
      validUntil: json.validUntil,
    });
  }
}

module.exports = TimeBoundContract;
