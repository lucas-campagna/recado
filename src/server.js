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
    try {
      await fs.access(sessionPath, fs.constants.F_OK);
    } catch {
      throw new Error("Client not found");
    }

    const waClient = new WhatsAppClient({ clientId, sessionPath });
    clients.set(clientId, waClient);

    return new Promise((resolve, reject) => {
      waClient.on("ready", () => {
        resolve(waClient);
      });
      waClient.on("auth_failure", (msg) => {
        clients.delete(clientId);
        reject(new Error("Authentication failed: " + msg));
      });
      waClient.initialize().catch((err) => {
        clients.delete(clientId);
        reject(err);
      });
    });
  }

  if (!client.isReady()) {
    throw new Error("Client not ready");
  }
  return client;
}

app.post("/clients", async (req, res) => {
  try {
    const clientId = crypto.randomUUID();
    const sessionPath = getClientPath(clientId);

    console.log(`➕ Creating client ${clientId}`);

    const waClient = new WhatsAppClient({ clientId, sessionPath });
    clients.set(clientId, waClient);

    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    });

    res.write(`data: ${JSON.stringify({ clientId })}\n\n`);

    waClient.on("qr", (qr) => {
      console.log(`📱 QR code generated for client ${clientId}`);
      res.write(`data: ${JSON.stringify({ qr })}\n\n`);
    });

    waClient.on("ready", () => {
      console.log(`✅ Client ${clientId} is ready`);
      res.write(`data: ${JSON.stringify({ ready: true })}\n\n`);
      res.end();
    });

    waClient.on("auth_failure", (msg) => {
      console.error(`❌ Client ${clientId} auth failure: ${msg}`);
      res.write(`data: ${JSON.stringify({ error: `Auth failure: ${msg}` })}\n\n`);
      res.end();
    });

    waClient.on("disconnected", (reason) => {
      console.log(`🔌 Client ${clientId} disconnected: ${reason}`);
    });

    await waClient.initialize();
  } catch (err) {
    console.error(`❌ Failed to create client: ${err.message}`);
    res.write(`data: ${JSON.stringify({ error: err.message })}\n\n`);
    res.end();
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
  const page = parseInt(req.query.page) || 1;
  const pageSize = parseInt(req.query.pageSize) || 50;

  try {
    console.log(`💬 Fetching chats for client ${clientId}`);
    const waClient = await getClient(clientId);
    const chats = await waClient.getChats();
    console.log(`✅ Retrieved ${chats.length} chats for client ${clientId}`);

    const start = (page - 1) * pageSize;
    const end = start + pageSize;
    const paginatedChats = chats.slice(start, end);

    res.json({
      data: paginatedChats,
      page,
      pageSize,
      total: chats.length,
    });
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
  const page = parseInt(req.query.page) || 1;
  const pageSize = parseInt(req.query.pageSize) || 50;

  try {
    console.log(`👥 Fetching contacts for client ${clientId}`);
    const waClient = await getClient(clientId);
    const contacts = await waClient.getContacts();
    console.log(
      `✅ Retrieved ${contacts.length} contacts for client ${clientId}`,
    );

    const start = (page - 1) * pageSize;
    const end = start + pageSize;
    const paginatedContacts = contacts.slice(start, end);

    res.json({
      data: paginatedContacts,
      page,
      pageSize,
      total: contacts.length,
    });
  } catch (err) {
    console.error(
      `❌ Failed to fetch contacts for client ${clientId}: ${err.message}`,
    );
    res.status(500).json({ error: err.message });
  }
});

app.get("/clients/:clientId/contacts/search", async (req, res) => {
  const { clientId } = req.params;
  const { q } = req.query;

  if (!q) {
    return res.status(400).json({ error: "Query parameter 'q' is required" });
  }

  try {
    console.log(`🔍 Searching contacts for "${q}" in client ${clientId}`);
    const waClient = await getClient(clientId);

    const isPhoneNumber = /^[+\d\s\-()]+$/.test(q);

    if (isPhoneNumber) {
      const cleanNumber = q.replace(/[\s\-\(\)]/g, "");
      const numberId = await waClient.getNumberId(cleanNumber);

      if (numberId) {
        console.log(`✅ Found number ID: ${numberId._serialized}`);
        res.json({ id: numberId._serialized });
      } else {
        console.log(`⚠️ No WhatsApp account found for: ${q}`);
        res.json({ id: null });
      }
      return;
    }

    const contacts = await waClient.getContacts();
    const query = q.toLowerCase();
    const matches = contacts.filter((contact) => {
      const name = contact.name?.toLowerCase() || "";
      const pushname = contact.pushname?.toLowerCase() || "";
      return name.includes(query) || pushname.includes(query);
    });

    console.log(`✅ Found ${matches.length} contacts matching "${q}"`);
    res.json(
      matches.map((c) => ({
        id: c.id._serialized,
        name: c.name || null,
        pushname: c.pushname || null,
      })),
    );
  } catch (err) {
    console.error(
      `❌ Failed to search contacts for client ${clientId}: ${err.message}`,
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
