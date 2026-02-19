const PermissionContract = require('../../src/contracts/permission');

describe('PermissionContract', () => {
  describe('constructor', () => {
    it('should create contract with default permissions as false', () => {
      const contract = new PermissionContract({});
      expect(contract.permissions.sendMessage).toBe(false);
      expect(contract.permissions.readMessages).toBe(false);
      expect(contract.permissions.readContacts).toBe(false);
      expect(contract.permissions.readGroups).toBe(false);
      expect(contract.permissions.readStatus).toBe(false);
      expect(contract.permissions.manageDevice).toBe(false);
    });

    it('should create contract with global true permissions', () => {
      const contract = new PermissionContract({
        sendMessage: true,
        readContacts: true,
      });
      expect(contract.permissions.sendMessage).toBe(true);
      expect(contract.permissions.readContacts).toBe(true);
      expect(contract.permissions.readMessages).toBe(false);
    });

    it('should create contract with chat-scoped permissions', () => {
      const contract = new PermissionContract({
        sendMessage: ['chat1@c.us', 'chat2@group.g.us'],
        readMessages: true,
      });
      expect(contract.permissions.sendMessage).toEqual(['chat1@c.us', 'chat2@group.g.us']);
      expect(contract.permissions.readMessages).toBe(true);
    });
  });

  describe('evaluate', () => {
    it('should return true when global permission is granted', () => {
      const contract = new PermissionContract({ sendMessage: true });
      const result = contract.evaluate({ action: 'sendMessage', chatId: 'any@chat.com' });
      expect(result).toBe(true);
    });

    it('should return false when global permission is denied', () => {
      const contract = new PermissionContract({ sendMessage: false });
      const result = contract.evaluate({ action: 'sendMessage', chatId: 'any@chat.com' });
      expect(result).toBe(false);
    });

    it('should return true when chat is in allowed list', () => {
      const contract = new PermissionContract({
        sendMessage: ['chat1@c.us', 'chat2@group.g.us'],
      });
      const result = contract.evaluate({ action: 'sendMessage', chatId: 'chat1@c.us' });
      expect(result).toBe(true);
    });

    it('should return false when chat is not in allowed list', () => {
      const contract = new PermissionContract({
        sendMessage: ['chat1@c.us', 'chat2@group.g.us'],
      });
      const result = contract.evaluate({ action: 'sendMessage', chatId: 'notallowed@c.us' });
      expect(result).toBe(false);
    });

    it('should return false for unknown action', () => {
      const contract = new PermissionContract({ sendMessage: true });
      const result = contract.evaluate({ action: 'unknownAction', chatId: 'any@chat.com' });
      expect(result).toBe(false);
    });

    it('should return false when permission is not set and chat specified', () => {
      const contract = new PermissionContract({ sendMessage: false });
      const result = contract.evaluate({ action: 'sendMessage', chatId: 'any@chat.com' });
      expect(result).toBe(false);
    });

    it('should work with readMessages by chat', () => {
      const contract = new PermissionContract({
        readMessages: ['chat1@c.us'],
      });
      expect(contract.evaluate({ action: 'readMessages', chatId: 'chat1@c.us' })).toBe(true);
      expect(contract.evaluate({ action: 'readMessages', chatId: 'chat2@c.us' })).toBe(false);
    });

    it('should work with readMessages as global true', () => {
      const contract = new PermissionContract({
        readMessages: true,
      });
      expect(contract.evaluate({ action: 'readMessages', chatId: 'any@chat.com' })).toBe(true);
    });
  });

  describe('serialize', () => {
    it('should serialize global permissions to JSON', () => {
      const contract = new PermissionContract({ sendMessage: true, readContacts: true });
      const json = contract.serialize();
      expect(json.type).toBe('permission');
      expect(json.permissions.sendMessage).toBe(true);
      expect(json.permissions.readContacts).toBe(true);
    });

    it('should serialize chat-scoped permissions to JSON', () => {
      const contract = new PermissionContract({
        sendMessage: ['chat1@c.us', 'chat2@group.g.us'],
      });
      const json = contract.serialize();
      expect(json.permissions.sendMessage).toEqual(['chat1@c.us', 'chat2@group.g.us']);
    });
  });

  describe('deserialize', () => {
    it('should deserialize global permissions from JSON', () => {
      const json = {
        type: 'permission',
        permissions: {
          sendMessage: true,
          readContacts: false,
        },
      };
      const contract = PermissionContract.deserialize(json);
      expect(contract.permissions.sendMessage).toBe(true);
      expect(contract.permissions.readContacts).toBe(false);
    });

    it('should deserialize chat-scoped permissions from JSON', () => {
      const json = {
        type: 'permission',
        permissions: {
          sendMessage: ['chat1@c.us', 'chat2@group.g.us'],
        },
      };
      const contract = PermissionContract.deserialize(json);
      expect(contract.permissions.sendMessage).toEqual(['chat1@c.us', 'chat2@group.g.us']);
    });

    it('should throw error for invalid JSON', () => {
      expect(() => PermissionContract.deserialize({ type: 'invalid' })).toThrow();
    });
  });

  describe('static type', () => {
    it('should have type "permission"', () => {
      expect(PermissionContract.type).toBe('permission');
    });
  });
});
