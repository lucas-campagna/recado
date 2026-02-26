const DeviceManager = require('../device-manager');

function getConfig() {
  return {
    region: process.env.AWS_REGION,
    credentials: {
      accessKeyId: process.env.AWS_ACCESS_KEY_ID,
      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    },
    bucketName: process.env.BUCKET_NAME,
  };
}

let deviceManager = null;
let eventEmitter = null;

function setEventEmitter(emitter) {
  eventEmitter = emitter;
}

function getDeviceManager() {
  if (!deviceManager) {
    deviceManager = new DeviceManager(getConfig());

    if (eventEmitter) {
      deviceManager.on('qr', (data) => {
        eventEmitter.emit('qr', data);
      });
      deviceManager.on('pairingCode', (data) => {
        eventEmitter.emit('pairingCode', data);
      });
      deviceManager.on('authenticated', (data) => {
        eventEmitter.emit('authenticated', data);
      });
      deviceManager.on('deviceConnected', (data) => {
        eventEmitter.emit('deviceConnected', data);
      });
      deviceManager.on('deviceDisconnected', (data) => {
        eventEmitter.emit('deviceDisconnected', data);
      });
      deviceManager.on('authFailure', (data) => {
        eventEmitter.emit('authFailure', data);
      });
    }
  }
  return deviceManager;
}

async function pair(clientId) {
  const manager = getDeviceManager();
  return await manager.pair(clientId);
}

async function disconnect(clientId) {
  const manager = getDeviceManager();
  await manager.disconnect(clientId);
  return { message: `Device ${clientId} disconnected` };
}

async function status(clientId) {
  const manager = getDeviceManager();

  if (clientId) {
    return await manager.getStatus(clientId);
  }

  const keys = await manager.storage.list('sessions/');
  const clientIds = [...new Set(keys.map(k => k.split('/')[1]))];

  if (clientIds.length === 0) {
    return { devices: [] };
  }

  const statuses = await Promise.all(
    clientIds.map(async (id) => await manager.getStatus(id))
  );

  return { devices: statuses };
}

module.exports = {
  pair,
  disconnect,
  status,
  setEventEmitter,
  getDeviceManager,
};
