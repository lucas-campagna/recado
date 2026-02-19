const Contract = require('./base');

class PermissionContract extends Contract {
  static type = 'permission';

  static DEFAULT_PERMISSIONS = {
    sendMessage: false,
    readMessages: false,
    readContacts: false,
    readGroups: false,
    readStatus: false,
    manageDevice: false,
  };

  constructor(options = {}) {
    super({ ...PermissionContract.DEFAULT_PERMISSIONS, ...options });
    this.permissions = { ...PermissionContract.DEFAULT_PERMISSIONS, ...options };
  }

  evaluate(context) {
    const { action, chatId } = context;
    const permission = this.permissions[action];

    if (permission === undefined || permission === false) {
      return false;
    }

    if (permission === true) {
      return true;
    }

    if (Array.isArray(permission)) {
      if (!chatId) {
        return false;
      }
      return permission.includes(chatId);
    }

    return false;
  }

  serialize() {
    return {
      type: PermissionContract.type,
      permissions: this.permissions,
    };
  }

  static deserialize(json) {
    if (json.type !== PermissionContract.type) {
      throw new Error(`Invalid contract type: ${json.type}`);
    }
    return new PermissionContract(json.permissions);
  }
}

module.exports = PermissionContract;
