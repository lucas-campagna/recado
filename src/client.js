const { Client: ClientWpp, RemoteAuth } = require("whatsapp-web.js");
const { AwsS3Store } = require("wwebjs-aws-s3");
const {
  S3Client,
  // PutObjectCommand,
  // HeadObjectCommand,
  // GetObjectCommand,
  // DeleteObjectCommand,
} = require("@aws-sdk/client-s3");

const timeout = eval(process.env.TIMEOUT_MS);

const defaultArgs = {
  puppeteer: {
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  },
};

const s3 = new S3Client({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
  // httpOptions: {
  //   timeout: timeout,
  // },
});

const store = new AwsS3Store({
  bucketName: process.env.BUCKET_NAME,
  remoteDataPath: process.env.REMOTE_DATA_PATH,
  s3Client: s3,
});

class Client extends ClientWpp {
  constructor(clientId, dataPath) {
    super({
      ...defaultArgs,
      authStrategy: new RemoteAuth({
        clientId,
        dataPath,
        store,
        backupSyncIntervalMs: timeout,
      }),
    });
  }
}

export default Client;
