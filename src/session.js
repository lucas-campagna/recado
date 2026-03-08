const { RemoteAuth } = require("whatsapp-web.js");
const { AwsS3Store } = require("wwebjs-aws-s3");
const {
  S3Client,
  PutObjectCommand,
  HeadObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} = require("@aws-sdk/client-s3");
const { promises: fs } = require("fs");
const path = require("path");

function isAwsConfigured() {
  return !!(
    process.env.AWS_REGION &&
    process.env.AWS_ACCESS_KEY_ID &&
    process.env.AWS_SECRET_ACCESS_KEY &&
    process.env.BUCKET_NAME
  );
}

function getAuthStrategy(options = {}) {
  const { clientId } = options;
  const sessionPath = getSessionPath(clientId);

  if (isAwsConfigured()) {
    console.log(`📱 Using AWS S3 RemoteAuth for client: ${clientId}`);
    const s3 = new S3Client({
      region: process.env.AWS_REGION,
      credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
      },
    });

    const store = new AwsS3Store({
      bucketName: process.env.BUCKET_NAME,
      remoteDataPath: "whatsapp-sessions/",
      s3Client: s3,
      putObjectCommand: PutObjectCommand,
      headObjectCommand: HeadObjectCommand,
      getObjectCommand: GetObjectCommand,
      deleteObjectCommand: DeleteObjectCommand,
    });

    return new RemoteAuth({
      store,
      clientId,
      dataPath: sessionPath,
      backupSyncIntervalMs: 300000,
    });
  }

  const { LocalAuth } = require("whatsapp-web.js");
  console.log(`📱 Using LocalAuth for client: ${clientId}`);
  return new LocalAuth({
    clientId,
    dataPath: sessionPath,
  });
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
  const basePath = process.env.WA_SESSION_PATH || "/";
  return path.join(basePath, "sessions", clientId);
}

async function sessionExists(clientId) {
  if (isAwsConfigured()) {
    console.log(`🔍 Checking S3 for session: ${clientId}`);
    const store = getS3Store();
    const exists = await store.sessionExists({ session: clientId });
    console.log(
      exists
        ? `✅ Session found in S3: ${clientId}`
        : `❌ Session not found in S3: ${clientId}`,
    );
    return exists;
  }

  const sessionPath = getSessionPath(clientId);
  console.log(`🔍 Checking local filesystem for session: ${clientId}`);
  try {
    await fs.access(sessionPath, fs.constants.F_OK);
    console.log(`✅ Session found locally: ${clientId}`);
    return true;
  } catch {
    console.log(`❌ Session not found locally: ${clientId}`);
    return false;
  }
}

module.exports = { getAuthStrategy, isAwsConfigured, sessionExists };
