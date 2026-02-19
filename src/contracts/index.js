class ContractRegistry {
  static _registry = {};

  static register(type, ContractClass) {
    if (this._registry[type]) {
      throw new Error(`Contract type "${type}" is already registered`);
    }
    this._registry[type] = ContractClass;
  }

  static get(type) {
    if (!this._registry[type]) {
      throw new Error(`Contract type "${type}" is not registered`);
    }
    return this._registry[type];
  }

  static deserialize(json) {
    const ContractClass = this.get(json.type);
    return ContractClass.deserialize(json);
  }

  static list() {
    return Object.keys(this._registry);
  }
}

module.exports = ContractRegistry;
