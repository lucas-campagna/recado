const TokenManager = require('../token-manager');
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

let tokenManager = null;
let deviceManager = null;

function getTokenManager() {
  if (!tokenManager) {
    tokenManager = new TokenManager(getConfig());
  }
  return tokenManager;
}

function getDeviceManager() {
  if (!deviceManager) {
    deviceManager = new DeviceManager(getConfig());
  }
  return deviceManager;
}

async function sendMessage(phone, message, token) {
  const tokenMgr = getTokenManager();
  const deviceMgr = getDeviceManager();

  const validation = await tokenMgr.validate(token);

  if (!validation) {
    throw new Error('Token is invalid or revoked');
  }

  const context = { action: 'sendMessage', chatId: phone };
  const evaluation = tokenMgr.evaluateContracts(validation.contracts, context);

  if (!evaluation.allowed) {
    throw new Error(`Permission denied: ${evaluation.reasons.join(', ')}`);
  }

  const clientId = validation.clientId;
  let client = deviceMgr.getClient(clientId);

  if (!client || !client.info?.wid) {
    await deviceMgr.pair(clientId);
    client = deviceMgr.getClient(clientId);

    await new Promise((resolve) => {
      client.once('ready', resolve);
      setTimeout(resolve, 30000);
    });
  }

  await client.sendMessage(phone, message);

  return { message: `Message sent to ${phone}` };
}

module.exports = {
  sendMessage,
};
