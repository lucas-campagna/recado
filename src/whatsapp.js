const { EventEmitter } = require("events");
const { Client, LocalAuth, MessageMedia } = require("whatsapp-web.js");
const { getAuthStrategy } = require("./session");

class WhatsAppClient extends EventEmitter {
  constructor(options = {}) {
    super();
    this.client = null;
    this.clientId = options.clientId || null;
  }

  initialize() {
    const authStrategy = getAuthStrategy({
      clientId: this.clientId,
    });

    this.client = new Client({
      authStrategy,
      puppeteer: {
        executablePath:
          "/root/.cache/puppeteer/chrome/linux-146.0.7680.31/chrome-linux64/chrome",
        headless: true,
        args: ["--no-sandbox", "--disable-setuid-sandbox"],
      },
    });

    this.client.on("qr", (qr) => {
      console.log(`📱 Scan this QR code with WhatsApp: ${qr.slice(0, 9)}...`);
      this.emit("qr", qr);
    });

    this.client.on("loading_screen", (percent, message) => {
      console.log(`📱 Loading session: ${percent}% - ${message}`);
    });

    this.client.on("remote_session_saved", () => {
      console.log("✅ Remote session saved!");
      this.emit("remote_session_saved");
    });
    this.client.on("ready", () => {
      console.log("✅ WhatsApp client is ready!");
      this.emit("ready");
    });

    this.client.on("authenticated", () => {
      console.log("✅ Authenticated successfully");
    });

    this.client.on("auth_failure", (msg) => {
      console.error("❌ Authentication failed:", msg);
      this.emit("auth_failure", msg);
    });

    this.client.on("disconnected", (reason) => {
      console.log("❌ Client disconnected:", reason);
      this.emit("disconnected", reason);
    });

    return this.client.initialize();
  }

  async sendMessage(chatId, content, options = {}) {
    if (!this.client) {
      throw new Error(
        "WhatsApp client not initialized. Call initialize() first.",
      );
    }

    if (!this.client.info) {
      throw new Error('WhatsApp client not ready. Wait for "ready" event.');
    }

    let messageContent = content;

    if (options.media) {
      let media;
      if (options.media.startsWith("http")) {
        media = await MessageMedia.fromUrl(options.media);
      } else {
        media = MessageMedia.fromFilePath(options.media);
      }
      messageContent = media;
    }

    return await this.client.sendMessage(chatId, messageContent, {
      caption: options.caption,
    });
  }

  async sendTextMessage(chatId, text) {
    return await this.sendMessage(chatId, text);
  }

  async sendMediaMessage(chatId, mediaPath, caption = null) {
    return await this.sendMessage(chatId, "", { media: mediaPath, caption });
  }

  async sendMediaFromUrl(chatId, mediaUrl, caption = null) {
    return await this.sendMessage(chatId, "", { media: mediaUrl, caption });
  }

  async getChatById(chatId) {
    if (!this.client) {
      throw new Error("WhatsApp client not initialized.");
    }
    return await this.client.getChatById(chatId);
  }

  async getContacts() {
    if (!this.client) {
      throw new Error("WhatsApp client not initialized.");
    }
    return await this.client.getContacts();
  }

  async getNumberId(phoneNumber) {
    if (!this.client) {
      throw new Error("WhatsApp client not initialized.");
    }
    return await this.client.getNumberId(phoneNumber);
  }

  async getChats() {
    if (!this.client) {
      throw new Error("WhatsApp client not initialized.");
    }
    return await this.client.getChats();
  }

  onMessage(handler) {
    if (!this.client) {
      throw new Error("WhatsApp client not initialized.");
    }
    this.client.on("message", handler);
  }

  onMessageCreate(handler) {
    if (!this.client) {
      throw new Error("WhatsApp client not initialized.");
    }
    this.client.on("message_create", handler);
  }

  onDisconnect(handler) {
    if (!this.client) {
      throw new Error("WhatsApp client not initialized.");
    }
    this.client.on("disconnected", handler);
  }

  isReady() {
    return this.client && this.client.info;
  }

  getClient() {
    return this.client;
  }

  async destroy() {
    if (this.client) {
      await this.client.destroy();
      this.client = null;
    }
  }
}

module.exports = WhatsAppClient;
