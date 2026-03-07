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
    const store = getS3Store();
    return await store.sessionExists({ session: clientId });
  }

  const sessionPath = getSessionPath(clientId);
  try {
    await fs.access(sessionPath, fs.constants.F_OK);
    return true;
  } catch {
    return false;
  }
}

module.exports = { getAuthStrategy, isAwsConfigured, sessionExists };
