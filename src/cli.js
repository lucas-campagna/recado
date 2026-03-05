const { Command } = require("commander");
const fs = require("fs");
const path = require("path");
const qrcode = require("qrcode-terminal");

const CONFIG_PATH = path.join(process.cwd(), ".recado.json");
const BASE_URL = "http://localhost:3000";

function loadConfig() {
  if (!fs.existsSync(CONFIG_PATH)) {
    return {};
  }
  return JSON.parse(fs.readFileSync(CONFIG_PATH, "utf8"));
}

function saveConfig(clientId) {
  fs.writeFileSync(CONFIG_PATH, JSON.stringify({ clientId }, null, 2));
}

function clearConfig() {
  if (fs.existsSync(CONFIG_PATH)) {
    fs.unlinkSync(CONFIG_PATH);
  }
}

function getClientId(options) {
  return options.clientId || loadConfig().clientId;
}

async function request(method, endpoint, body = null) {
  const url = `${BASE_URL}${endpoint}`;
  const opts = {
    method,
    headers: { "Content-Type": "application/json" },
  };
  if (body) opts.body = JSON.stringify(body);

  const res = await fetch(url, opts);
  const data = await res.json();

  if (!res.ok) {
    console.error(`Error: ${data.error}`);
    process.exit(1);
  }
  return data;
}

const program = new Command();

program.option("-c, --clientId <id>", "Override clientId from config");

program
  .command("init")
  .description("Create new client and save to config")
  .action(async (opts) => {
    try {
      console.log("Initializing new client...");
      const data = await request("POST", "/clients");
      console.log(`Client ID: ${data.clientId}\n`);
      console.log("Scan this QR code with your WhatsApp app:\n");
      qrcode.generate(data.qr, { small: true });
      console.log('\nUse "npm run recado status" to check when connected.\n');
      saveConfig(data.clientId);
    } catch (err) {
      console.error("Failed to initialize client:", err.message);
      process.exit(1);
    }
  });

program
  .command("status")
  .description("Check if client is connected")
  .action(async (opts) => {
    const clientId = getClientId(opts);
    if (!clientId) {
      console.error(
        'No clientId found. Run "recado init" first or use -c option.',
      );
      process.exit(1);
    }
    const data = await request("GET", `/clients/${clientId}/status`);
    console.log(`Client ${clientId} ready: ${data.ready}`);
  });

program
  .command("send <chatId> <message...>")
  .description("Send a text message")
  .action(async (chatId, message, opts) => {
    const clientId = getClientId(opts);
    if (!clientId) {
      console.error(
        'No clientId found. Run "recado init" first or use -c option.',
      );
      process.exit(1);
    }
    const text = message.join(" ");
    const data = await request("POST", `/clients/${clientId}/messages`, {
      chatId,
      text,
    });
    console.log("Message sent:", data.id);
  });

program
  .command("chats")
  .description("List all chats")
  .action(async (opts) => {
    const clientId = getClientId(opts);
    if (!clientId) {
      console.error(
        'No clientId found. Run "recado init" first or use -c option.',
      );
      process.exit(1);
    }
    const data = await request("GET", `/clients/${clientId}/chats`);
    data.forEach((chat) => {
      console.log(`${chat.id} - ${chat.name}`);
    });
  });

program
  .command("contacts")
  .description("List all contacts")
  .action(async (opts) => {
    const clientId = getClientId(opts);
    if (!clientId) {
      console.error(
        'No clientId found. Run "recado init" first or use -c option.',
      );
      process.exit(1);
    }
    const data = await request("GET", `/clients/${clientId}/contacts`);
    data.forEach((contact) => {
      console.log(
        `${contact.id} - ${contact.name || contact.pushname || "Unknown"}`,
      );
    });
  });

program
  .command("disconnect")
  .description("Disconnect client and clear config")
  .action(async (opts) => {
    const clientId = getClientId(opts);
    if (!clientId) {
      console.error(
        'No clientId found. Run "recado init" first or use -c option.',
      );
      process.exit(1);
    }
    await request("DELETE", `/clients/${clientId}`);
    console.log("Client disconnected");
    clearConfig();
  });

program
  .command("ping-pong")
  .description("Toggle ping-pong mode (replies with pong to !ping)")
  .option("-t, --toggle", "Toggle the ping-pong mode")
  .action(async (opts) => {
    const clientId = getClientId(opts);
    if (!clientId) {
      console.error(
        'No clientId found. Run "recado init" first or use -c option.',
      );
      process.exit(1);
    }
    const current = await request("GET", `/clients/${clientId}/ping-pong`);
    console.log(`Ping-pong currently: ${current.enabled ? "ON" : "OFF"}`);
    if (opts.toggle) {
      const result = await request("POST", `/clients/${clientId}/ping-pong`);
      console.log(`Ping-pong now: ${result.enabled ? "ON" : "OFF"}`);
    }
  });

program.parse();
