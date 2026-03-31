const { RemoteAuth } = require('whatsapp-web.js')
const { AwsS3Store } = require('wwebjs-aws-s3')
const {
  S3Client,
  PutObjectCommand,
  HeadObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} = require('@aws-sdk/client-s3')
const fs = require('fs')
const { promises: fsp } = fs
const path = require('path')

function isAwsConfigured() {
  return !!(
    process.env.AWS_REGION &&
    process.env.AWS_ACCESS_KEY_ID &&
    process.env.AWS_SECRET_ACCESS_KEY &&
    process.env.BUCKET_NAME
  );
}

function getAuthStrategy(options = {}) {
  const { clientId } = options
  const sessionPath = getSessionPath(clientId)

  // Prefer a local session when present (fast, sync check)
  if (localSessionExistsSync(clientId)) {
    // Use RemoteAuth when a RemoteAuth-<clientId> folder exists locally so the
    // exact userDataDir is preserved. If AWS is not configured, provide a
    // no-op store to satisfy the RemoteAuth constructor; RemoteAuth will
    // prefer the local userDataDir and won't call the store.extract in that
    // case.
    const store = isAwsConfigured() ? getS3Store() : {
      sessionExists: async () => false,
      extract: async () => false,
      save: async () => false,
      delete: async () => false,
    }

    console.log(`📱 Using RemoteAuth for client: ${clientId} (local session present)`)
    return new RemoteAuth({
      store,
      clientId,
      dataPath: sessionPath,
      backupSyncIntervalMs: 60_000,
    })
  }

  if (isAwsConfigured()) {
    console.log(`📱 Using AWS S3 RemoteAuth for client: ${clientId}`)
    const store = getS3Store()

    return new RemoteAuth({
      store,
      clientId,
      dataPath: sessionPath,
      backupSyncIntervalMs: 60_000,
    })
  }

  // Fallback to LocalAuth (no AWS configured and no local session)
  const { LocalAuth } = require('whatsapp-web.js')
  console.log(`📱 Using LocalAuth for client: ${clientId}`)
  return new LocalAuth({
    clientId,
    dataPath: sessionPath,
  })
}

function getS3Store() {
  const s3 = new S3Client({
    region: process.env.AWS_REGION,
    credentials: {
      accessKeyId: process.env.AWS_ACCESS_KEY_ID,
      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    },
  });

  return new AwsS3Store({
    bucketName: process.env.BUCKET_NAME,
    remoteDataPath: "whatsapp-sessions/",
    s3Client: s3,
    putObjectCommand: PutObjectCommand,
    headObjectCommand: HeadObjectCommand,
    getObjectCommand: GetObjectCommand,
    deleteObjectCommand: DeleteObjectCommand,
  });
}

function getSessionPath(clientId) {
  const basePath = process.env.WA_SESSION_PATH || '/'
  return path.join(basePath, 'sessions', clientId)
}

function getSessionName(clientId) {
  return clientId ? `RemoteAuth-${clientId}` : 'RemoteAuth'
}

function localSessionExistsSync(clientId) {
  try {
    const sessionDir = path.join(getSessionPath(clientId), getSessionName(clientId))
    fs.accessSync(sessionDir, fs.constants.R_OK)
    return true
  } catch {
    return false
  }
}

async function sessionExists(clientId) {
  // Fast local check first (preferred)
  if (localSessionExistsSync(clientId)) {
    console.log(`✅ Session found locally: ${clientId}`)
    return { exists: true, source: 'local', sessionKey: path.join(getSessionPath(clientId), getSessionName(clientId)) }
  }

  // If AWS is configured, check remote store
  if (isAwsConfigured()) {
    console.log(`🔍 Checking S3 for session: ${clientId}`)
    const store = getS3Store()
    const sessionKey = path.join(getSessionPath(clientId), getSessionName(clientId))
    try {
      const exists = await store.sessionExists({ session: sessionKey })
      console.log(
        exists
          ? `✅ Session found in S3: ${clientId}`
          : `❌ Session not found in S3: ${clientId}`,
      )
      return { exists: !!exists, source: exists ? 's3' : null, sessionKey }
    } catch (err) {
      console.error('❌ Error checking S3 for session:', err.message)
      return { exists: false, source: null, sessionKey }
    }
  }

  console.log(`❌ Session not found locally and no S3 configured: ${clientId}`)
  return { exists: false, source: null, sessionKey: path.join(getSessionPath(clientId), getSessionName(clientId)) }
}

module.exports = { getAuthStrategy, isAwsConfigured, sessionExists };
