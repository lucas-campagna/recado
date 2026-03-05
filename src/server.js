const express = require("express");
const crypto = require("crypto");
const WhatsAppClient = require("./whatsapp");
const path = require("path");
const { promises: fs } = require("fs");

const app = express();
const clients = new Map();

app.use(express.json());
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

    const waClient = new WhatsAppClient({ sessionPath });
    clients.set(clientId, waClient);

    let qrCode = null;

    waClient.on("qr", (qr) => {
      qrCode = qr;
    });

    waClient.on("ready", () => {
      console.log(`Client ${clientId} is ready`);
    });

    await waClient.initialize();

    res.status(201).json({ clientId, qr: qrCode });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/clients/:clientId/status", async (req, res) => {
  try {
    const waClient = await getClient(req.params.clientId);
    res.json({ ready: waClient.isReady() });
  } catch (err) {
    res.status(404).json({ error: err.message });
  }
});

app.delete("/clients/:clientId", async (req, res) => {
  try {
    const waClient = await getClient(req.params.clientId);
    await waClient.destroy();
    clients.delete(req.params.clientId);
    res.json({ success: true });
  } catch (err) {
    res.status(404).json({ error: err.message });
  }
});

app.post("/clients/:clientId/messages", async (req, res) => {
  try {
    const waClient = await getClient(req.params.clientId);
    const { chatId, text } = req.body;

    if (!chatId || !text) {
      return res.status(400).json({ error: "chatId and text are required" });
    }

    const message = await waClient.sendTextMessage(chatId, text);
    res.json(message);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/clients/:clientId/messages/media", async (req, res) => {
  try {
    const waClient = await getClient(req.params.clientId);
    const { chatId, media, caption } = req.body;

    if (!chatId || !media) {
      return res.status(400).json({ error: "chatId and media are required" });
    }

    let message;
    if (media.startsWith("http")) {
      message = await waClient.sendMediaFromUrl(chatId, media, caption);
    } else {
      message = await waClient.sendMediaMessage(chatId, media, caption);
    }

    res.json(message);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/clients/:clientId/chats", async (req, res) => {
  try {
    const waClient = await getClient(req.params.clientId);
    const chats = await waClient.getChats();
    res.json(chats);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/clients/:clientId/chats/:chatId", async (req, res) => {
  try {
    const waClient = await getClient(req.params.clientId);
    const chat = await waClient.getChatById(req.params.chatId);
    res.json(chat);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/clients/:clientId/contacts", async (req, res) => {
  try {
    const waClient = await getClient(req.params.clientId);
    const contacts = await waClient.getContacts();
    res.json(contacts);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.use((err, req, res, next) => {
  res.status(500).json({ error: err.message });
});

const PORT = 3000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
