class Contract {
  constructor(options) {
    this.options = options;
    if (this.constructor === Contract) {
      throw new Error('Contract is abstract and cannot be instantiated directly');
    }
  }

  evaluate(context) {
    throw new Error('evaluate must be implemented');
  }

  serialize() {
    throw new Error('serialize must be implemented');
  }

  static deserialize(json) {
    throw new Error('deserialize must be implemented');
  }

  static get type() {
    throw new Error('type must be defined');
  }
}

module.exports = Contract;
