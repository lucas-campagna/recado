const DeviceManager = require('../src/device-manager');

jest.mock('whatsapp-web.js');
jest.mock('wwebjs-aws-s3');

const { Client } = require('whatsapp-web.js');

describe('DeviceManager', () => {
  let deviceManager;
  let mockStorage;
  let mockClient;

  beforeEach(() => {
    jest.clearAllMocks();
    mockStorage = {
      get: jest.fn(),
      put: jest.fn(),
      delete: jest.fn(),
      exists: jest.fn(),
    };

    mockClient = {
      on: jest.fn(),
      once: jest.fn(),
      initialize: jest.fn().mockResolvedValue(undefined),
      logout: jest.fn().mockResolvedValue(undefined),
      requestPairingCode: jest.fn().mockResolvedValue({ code: '123456' }),
      info: {
        wid: { user: 'test-user' },
      },
    };

    Client.mockImplementation(() => mockClient);

    deviceManager = new DeviceManager({
      storage: mockStorage,
    });
  });

  describe('constructor', () => {
    it('should accept storage instance', () => {
      expect(deviceManager.storage).toBe(mockStorage);
    });
  });

  describe('pair', () => {
    it('should create client and request pairing code', async () => {
      const result = await deviceManager.pair('client-123');

      expect(result.clientId).toBe('client-123');
      expect(result.pairingCode).toBe('123456');
      expect(result.expiresAt).toBeInstanceOf(Date);
    });

    it('should emit pairingCode event', async () => {
      const eventCallback = jest.fn();
      deviceManager.on('pairingCode', eventCallback);

      await deviceManager.pair('client-123');

      expect(eventCallback).toHaveBeenCalledWith(
        expect.objectContaining({
          clientId: 'client-123',
          pairingCode: '123456',
        })
      );
    });

    it('should register event handlers on client', async () => {
      await deviceManager.pair('client-123');

      expect(mockClient.on).toHaveBeenCalledWith('qr', expect.any(Function));
      expect(mockClient.on).toHaveBeenCalledWith('ready', expect.any(Function));
      expect(mockClient.on).toHaveBeenCalledWith('disconnected', expect.any(Function));
    });

    it('should emit deviceConnected when ready', async () => {
      const eventCallback = jest.fn();
      deviceManager.on('deviceConnected', eventCallback);

      await deviceManager.pair('client-123');

      const readyHandler = mockClient.on.mock.calls.find(call => call[0] === 'ready')[1];
      readyHandler();

      expect(eventCallback).toHaveBeenCalledWith({ clientId: 'client-123' });
    });

    it('should emit qr event', async () => {
      const eventCallback = jest.fn();
      deviceManager.on('qr', eventCallback);

      await deviceManager.pair('client-123');

      const qrHandler = mockClient.on.mock.calls.find(call => call[0] === 'qr')[1];
      qrHandler('qr-code-data');

      expect(eventCallback).toHaveBeenCalledWith({
        clientId: 'client-123',
        qr: 'qr-code-data',
      });
    });
  });

  describe('getStatus', () => {
    it('should return disconnected if no session', async () => {
      mockStorage.exists.mockResolvedValue(false);

      const status = await deviceManager.getStatus('client-123');

      expect(status.clientId).toBe('client-123');
      expect(status.state).toBe('disconnected');
    });

    it('should return connected if client is ready', async () => {
      await deviceManager.pair('client-123');
      mockStorage.exists.mockResolvedValue(true);
      mockClient.info = { wid: { user: '1234567890' } };

      const status = await deviceManager.getStatus('client-123');

      expect(status.state).toBe('connected');
      expect(status.phone).toBe('1234567890');
    });

    it('should return connecting if client exists but not ready', async () => {
      await deviceManager.pair('client-123');
      mockStorage.exists.mockResolvedValue(true);
      mockClient.info = null;

      const status = await deviceManager.getStatus('client-123');

      expect(status.state).toBe('connecting');
    });
  });

  describe('disconnect', () => {
    it('should logout client and delete session', async () => {
      await deviceManager.pair('client-123');
      mockStorage.exists.mockResolvedValue(true);

      await deviceManager.disconnect('client-123');

      expect(mockClient.logout).toHaveBeenCalled();
      expect(mockStorage.delete).toHaveBeenCalledWith('sessions/client-123/session.json');
    });

    it('should emit deviceDisconnected event', async () => {
      const eventCallback = jest.fn();
      deviceManager.on('deviceDisconnected', eventCallback);

      await deviceManager.pair('client-123');
      mockStorage.exists.mockResolvedValue(true);
      await deviceManager.disconnect('client-123');

      expect(eventCallback).toHaveBeenCalledWith({ clientId: 'client-123' });
    });
  });

  describe('getClient', () => {
    it('should return client for clientId', async () => {
      await deviceManager.pair('client-123');
      const client = deviceManager.getClient('client-123');

      expect(client).toBeDefined();
    });

    it('should return undefined for unknown clientId', () => {
      const client = deviceManager.getClient('unknown');

      expect(client).toBeUndefined();
    });
  });
});
