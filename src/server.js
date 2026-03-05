const express = require("express");
const crypto = require("crypto");
const WhatsAppClient = require("./whatsapp");
const path = require("path");
const { promises: fs } = require("fs");

const app = express();
const clients = new Map();
const pingPongClients = new Map();

app.use(express.json());

app.use((req, res, next) => {
  const start = Date.now();
  res.on("finish", () => {
    const duration = Date.now() - start;
    console.log(
      `📥 ${req.method} ${req.originalUrl} - ${res.statusCode} (${duration}ms)`,
    );
  });
  next();
});

const getClientPath = (clientId) =>
  path.join(process.env.WA_SESSION_PATH ?? "./sessions/", clientId);

async function getClient(clientId) {
  const client = clients.get(clientId);
  if (!client) {
    const sessionPath = getClientPath(clientId);
    if (fs.access(sessionPath, fs.constants.F_OK)) {
      const waClient = new WhatsAppClient({ sessionPath });
      await waClient.initialize();
      clients.set(clientId, waClient);
      return waClient;
    }
    throw new Error("Client not found");
  }
  return client;
}

app.post("/clients", async (req, res) => {
  try {
    const clientId = crypto.randomUUID();
    const sessionPath = getClientPath(clientId);

    console.log(`➕ Creating client ${clientId}`);

    const waClient = new WhatsAppClient({ sessionPath });
    clients.set(clientId, waClient);

    let qrCode = null;

    waClient.on("qr", (qr) => {
      qrCode = qr;
    });

    waClient.on("ready", () => {
      console.log(`✅ Client ${clientId} is ready`);
    });

    waClient.on("auth_failure", (msg) => {
      console.error(`❌ Client ${clientId} auth failure: ${msg}`);
    });

    waClient.on("disconnected", (reason) => {
      console.log(`🔌 Client ${clientId} disconnected: ${reason}`);
    });

    await waClient.initialize();

    res.status(201).json({ clientId, qr: qrCode });
  } catch (err) {
    console.error(`❌ Failed to create client: ${err.message}`);
    res.status(500).json({ error: err.message });
  }
});

app.get("/clients/:clientId/status", async (req, res) => {
  const { clientId } = req.params;
  try {
    console.log(`🔍 Checking status for client ${clientId}`);
    const waClient = await getClient(clientId);
    const ready = waClient.isReady();
    console.log(`📊 Client ${clientId} status: ready=${ready}`);
    res.json({ ready });
  } catch (err) {
    console.error(
      `❌ Failed to get status for client ${clientId}: ${err.message}`,
    );
    res.status(404).json({ error: err.message });
  }
});

app.delete("/clients/:clientId", async (req, res) => {
  const { clientId } = req.params;
  try {
    console.log(`🗑️ Disconnecting client ${clientId}`);
    const waClient = await getClient(clientId);
    await waClient.destroy();
    clients.delete(clientId);
    console.log(`✅ Client ${clientId} disconnected`);
    res.json({ success: true });
  } catch (err) {
    console.error(`❌ Failed to disconnect client ${clientId}: ${err.message}`);
    res.status(404).json({ error: err.message });
  }
});

app.post("/clients/:clientId/messages", async (req, res) => {
  const { clientId } = req.params;
  try {
    const waClient = await getClient(clientId);
    const { chatId, text } = req.body;

    if (!chatId || !text) {
      return res.status(400).json({ error: "chatId and text are required" });
    }

    console.log(`💬 Sending text message to ${chatId} for client ${clientId}`);
    const message = await waClient.sendTextMessage(chatId, text);
    console.log(`✅ Message sent: ${message.id._serialized}`);
    res.json(message);
  } catch (err) {
    console.error(
      `❌ Failed to send message for client ${clientId}: ${err.message}`,
    );
    res.status(500).json({ error: err.message });
  }
});

app.post("/clients/:clientId/messages/media", async (req, res) => {
  const { clientId } = req.params;
  try {
    const waClient = await getClient(clientId);
    const { chatId, media, caption } = req.body;

    if (!chatId || !media) {
      return res.status(400).json({ error: "chatId and media are required" });
    }

    console.log(`📎 Sending media to ${chatId} for client ${clientId}`);
    let message;
    if (media.startsWith("http")) {
      message = await waClient.sendMediaFromUrl(chatId, media, caption);
    } else {
      message = await waClient.sendMediaMessage(chatId, media, caption);
    }

    console.log(`✅ Media sent: ${message.id._serialized}`);
    res.json(message);
  } catch (err) {
    console.error(
      `❌ Failed to send media for client ${clientId}: ${err.message}`,
    );
    res.status(500).json({ error: err.message });
  }
});

app.get("/clients/:clientId/chats", async (req, res) => {
  const { clientId } = req.params;
  try {
    console.log(`💬 Fetching chats for client ${clientId}`);
    const waClient = await getClient(clientId);
    const chats = await waClient.getChats();
    console.log(`✅ Retrieved ${chats.length} chats for client ${clientId}`);
    res.json(chats);
  } catch (err) {
    console.error(
      `❌ Failed to fetch chats for client ${clientId}: ${err.message}`,
    );
    res.status(500).json({ error: err.message });
  }
});

app.get("/clients/:clientId/chats/:chatId", async (req, res) => {
  const { clientId, chatId } = req.params;
  try {
    console.log(`💬 Fetching chat ${chatId} for client ${clientId}`);
    const waClient = await getClient(clientId);
    const chat = await waClient.getChatById(chatId);
    console.log(`✅ Retrieved chat ${chatId} for client ${clientId}`);
    res.json(chat);
  } catch (err) {
    console.error(
      `❌ Failed to fetch chat ${chatId} for client ${clientId}: ${err.message}`,
    );
    res.status(500).json({ error: err.message });
  }
});

app.get("/clients/:clientId/contacts", async (req, res) => {
  const { clientId } = req.params;
  try {
    console.log(`👥 Fetching contacts for client ${clientId}`);
    const waClient = await getClient(clientId);
    const contacts = await waClient.getContacts();
    console.log(
      `✅ Retrieved ${contacts.length} contacts for client ${clientId}`,
    );
    res.json(contacts);
  } catch (err) {
    console.error(
      `❌ Failed to fetch contacts for client ${clientId}: ${err.message}`,
    );
    res.status(500).json({ error: err.message });
  }
});

const pingPongHandler = async (message) => {
  if (message.body === "!ping") {
    console.log(`🏓 Ping received from ${message.from}, replying with pong`);
    await message.reply("pong");
  }
};

app.get("/clients/:clientId/ping-pong", async (req, res) => {
  const { clientId } = req.params;
  try {
    await getClient(clientId);
    const state = pingPongClients.get(clientId) || { enabled: false };
    console.log(`🏓 Ping-pong state for client ${clientId}: ${state.enabled}`);
    res.json({ enabled: state.enabled });
  } catch (err) {
    console.error(
      `❌ Failed to get ping-pong state for client ${clientId}: ${err.message}`,
    );
    res.status(404).json({ error: err.message });
  }
});

app.post("/clients/:clientId/ping-pong", async (req, res) => {
  const { clientId } = req.params;
  try {
    const waClient = await getClient(clientId);
    const currentState = pingPongClients.get(clientId) || {
      enabled: false,
      handler: null,
    };
    const newEnabled = !currentState.enabled;

    if (newEnabled) {
      currentState.handler = pingPongHandler;
      waClient.onMessageCreate(pingPongHandler);
      console.log(`🏓 Enabled ping-pong for client ${clientId}`);
    } else {
      console.log(`🏓 Disabled ping-pong for client ${clientId}`);
    }

    pingPongClients.set(clientId, {
      enabled: newEnabled,
      handler: currentState.handler,
    });
    res.json({ enabled: newEnabled });
  } catch (err) {
    console.error(
      `❌ Failed to toggle ping-pong for client ${clientId}: ${err.message}`,
    );
    res.status(500).json({ error: err.message });
  }
});

app.use((err, req, res, next) => {
  console.error(`❌ Server error: ${err.message}`);
  res.status(500).json({ error: err.message });
});

const PORT = 3000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
