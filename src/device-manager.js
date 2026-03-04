const { Client, LocalAuth } = require("whatsapp-web.js");
const { RemoteAuth } = require("whatsapp-web.js");
const { AwsS3Store } = require("wwebjs-aws-s3");
const { S3Client } = require("@aws-sdk/client-s3");
const EventEmitter = require("events");
const path = require("path");
const S3Storage = require("./storage/s3-storage");

function getAuthStrategy(clientId) {
  const localAuthPath = process.env.LOCAL_AUTH_PATH;

  if (localAuthPath) {
    const fs = require("fs");
    try {
      const stat = fs.statSync(localAuthPath);
      if (stat.isDirectory()) {
        return new LocalAuth({ clientId, dataPath: localAuthPath });
      }
    } catch {
      // Not a valid directory path, use LocalAuth without dataPath
    }
    return new LocalAuth({ clientId });
  }

  return null;
}

class DeviceManager extends EventEmitter {
  constructor(config) {
    super();
    if (config.storage) {
      this.storage = config.storage;
    } else {
      const S3Storage = require("./storage/s3-storage");
      this.storage = new S3Storage(config);
    }
    this.clients = new Map();
    this.config = config;
  }

  async pair(clientId) {
    const authStrategy = getAuthStrategy(clientId);

    let store;
    if (!authStrategy) {
      const s3 = new S3Client({
        region: this.config.region,
        credentials: this.config.credentials,
      });

      store = new AwsS3Store({
        bucketName: this.config.bucketName,
        remoteDataPath: `sessions/${clientId}`,
        s3Client: s3,
      });
    }

    const clientOptions = {
      puppeteer: {
        args: [
          "--no-sandbox",
          "--disable-setuid-sandbox",
          "--disable-dev-shm-usage",
          "--disable-accelerated-2d-canvas",
          "--no-first-run",
          "--no-zygote",
          "--disable-gpu",
          "--disable-web-security",
          "--disable-features=IsolateOrigins,site-per-process",
        ],
        headless: true,
        dumpio: false,
      },
    };

    if (authStrategy) {
      clientOptions.authStrategy = authStrategy;
    } else {
      clientOptions.authStrategy = new RemoteAuth({
        clientId,
        dataPath: `./sessions/${clientId}`,
        store,
        backupSyncIntervalMs: 300000,
      });
    }

    const client = new Client(clientOptions);

    this.clients.set(clientId, client);

    let qrReceived = false;
    let pairingCode = null;

    client.on("qr", async (qr) => {
      qrReceived = true;
      this.emit("qr", { clientId, qr });

      try {
        const result = await client.requestPairingCode();
        pairingCode = result.code;
        const expiresAt = new Date(Date.now() + 60 * 1000);
        this.emit("pairingCode", { clientId, pairingCode, expiresAt });
      } catch (error) {
        // Pairing code not available, QR code will be used
      }
    });

    client.on("ready", () => {
      this.emit("deviceConnected", { clientId });
    });

    client.on("disconnected", () => {
      this.emit("deviceDisconnected", { clientId });
    });

    client.on("auth_failure", (error) => {
      this.emit("authFailure", { clientId, error });
    });

    client.on("message", (msg) => {
      this.emit("message", { clientId, message: msg });
    });

    const fs = require("fs");
    const localAuthPath = process.env.LOCAL_AUTH_PATH;
    const basePath = localAuthPath || `./sessions/${clientId}`;

    let authenticated = false;

    client.on("authenticated", () => {
      authenticated = true;
      this.emit("authenticated", { clientId });
    });

    client.initialize().catch(async (error) => {
      if (authenticated) {
        console.log("Authentication complete, waiting for session save...");
        await new Promise((r) => setTimeout(r, 5000));
      }
    });

    if (!qrReceived) {
      const expiresAt = new Date(Date.now() + 60 * 1000);
      this.emit("pairingCode", { clientId, pairingCode: null, expiresAt });
    }

    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error("Authentication timed out"));
      }, 120000);

      const checkSession = () => {
        try {
          const sessionDir = path.join(basePath, `session-${clientId}`);
          if (fs.existsSync(sessionDir)) {
            const innerFile = path.join(sessionDir, "session.json");
            if (fs.existsSync(innerFile)) {
              clearTimeout(timeout);
              console.log("Session saved successfully");
              resolve({ clientId, connected: true });
              return true;
            }
          }
        } catch (e) {}
        return false;
      };

      const pollSession = () => {
        if (checkSession()) return;
        setTimeout(pollSession, 1000);
      };

      pollSession();

      client.once("auth_failure", (error) => {
        clearTimeout(timeout);
        reject(new Error(error));
      });
    });

    client.once("auth_failure", (error) => {
      clearTimeout(timeout);
      reject(new Error(error));
    });
  }

  async getStatus(clientId) {
    const sessionExists = await this.storage.exists(
      `sessions/${clientId}/session.json`,
    );

    if (!sessionExists) {
      return {
        clientId,
        state: "disconnected",
      };
    }

    const client = this.clients.get(clientId);

    if (!client) {
      return {
        clientId,
        state: "disconnected",
      };
    }

    if (client.info && client.info.wid) {
      return {
        clientId,
        state: "connected",
        phone: client.info.wid.user,
      };
    }

    return {
      clientId,
      state: "connecting",
    };
  }

  async disconnect(clientId) {
    const client = this.clients.get(clientId);
    if (client) {
      await client.logout();
      this.clients.delete(clientId);
    }
    await this.storage.delete(`sessions/${clientId}/session.json`);
    this.emit("deviceDisconnected", { clientId });
  }

  getClient(clientId) {
    return this.clients.get(clientId);
  }
}

module.exports = DeviceManager;
