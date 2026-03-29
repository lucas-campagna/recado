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
  // options may be a plain options object, a Commander Command instance,
  // or undefined when called from top-level. Check several fallbacks.
  if (!options) return loadConfig().clientId || process.env.RECADO_CLIENT_ID

  // If it's a plain object with clientId
  if (typeof options === 'object') {
    if (options.clientId) return options.clientId

    // Commander passes a Command object which has a parent and opts() method
    try {
      if (typeof options.opts === 'function') {
        const own = options.opts()
        if (own && own.clientId) return own.clientId
      }
    } catch (e) {}

    try {
      if (options.parent && typeof options.parent.opts === 'function') {
        const parentOpts = options.parent.opts()
        if (parentOpts && parentOpts.clientId) return parentOpts.clientId
      }
    } catch (e) {}
  }

  return loadConfig().clientId || process.env.RECADO_CLIENT_ID
}

async function request(method, endpoint, body = null, isSSE = false) {
  const url = `${BASE_URL}${endpoint}`;
  const opts = {
    method,
    headers: { "Content-Type": "application/json" },
  };
  if (body) opts.body = JSON.stringify(body);

  const res = await fetch(url, opts);

  if (isSSE) {
    return { res };
  }

  const data = await res.json();

  if (!res.ok) {
    console.error(`Error: ${data.error}`);
    process.exit(1);
  }
  return data;
}

async function* parseSSE(res) {
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() || "";

    for (const line of lines) {
      if (line.startsWith("data: ")) {
        const data = line.slice(6);
        try {
          yield JSON.parse(data);
        } catch {
          yield { raw: data };
        }
      }
    }
  }
}

const program = new Command();

program.option("-c, --clientId <id>", "Override clientId from config");

program
  .command("init")
  .description("Create new client and save to config")
  .action(async (opts) => {
    try {
      console.log("Initializing new client...\n");

      const { res } = await request("POST", "/clients", null, true);

      if (!res.ok) {
        const data = await res.json();
        console.error(`Error: ${data.error}`);
        process.exit(1);
      }

      let clientId = null;

      for await (const event of parseSSE(res)) {
        if (event.clientId) {
          clientId = event.clientId;
          console.log(`Client ID: ${clientId}\n`);
        }

        if (event.qr) {
          console.log("Scan this QR code with your WhatsApp app:\n");
          qrcode.generate(event.qr, { small: true });
          console.log("\nWaiting for scan... (scan again if expired)\n");
        }

        if (event.error) {
          console.error(`\n❌ Error: ${event.error}`);
          process.exit(1);
        }
      }

      console.log("✅ Client connected and ready!\n");
      saveConfig(clientId);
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
    console.log(
      `Client ${clientId} ready: \n${JSON.stringify(data.ready, null, 2)}`,
    );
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
  .option("-p, --page <number>", "Page number", "1")
  .action(async (opts) => {
    const clientId = getClientId(opts);
    if (!clientId) {
      console.error(
        'No clientId found. Run "recado init" first or use -c option.',
      );
      process.exit(1);
    }

    const response = await request(
      "GET",
      `/clients/${clientId}/chats?page=${opts.page}`,
    );
    const chats = response.data;
    chats.forEach((chat) => {
      console.log(`${chat.id} - ${chat.name}`);
    });

    const totalPages = Math.ceil(response.total / response.pageSize);
    console.log(
      `\nPage ${response.page} of ${totalPages} (${response.total} total)`,
    );
  });

program
  .command("contacts [query]")
  .description("List all contacts or search by name/phone number")
  .option("-p, --page <number>", "Page number", "1")
  .action(async (query, opts) => {
    const clientId = getClientId(opts);
    if (!clientId) {
      console.error(
        'No clientId found. Run "recado init" first or use -c option.',
      );
      process.exit(1);
    }

    if (query) {
      const data = await request(
        "GET",
        `/clients/${clientId}/contacts/search?q=${encodeURIComponent(query)}`,
      );

      if (data.id) {
        console.log(data.id);
      } else if (Array.isArray(data)) {
        if (data.length === 0) {
          console.log("No contacts found");
        } else {
          data.forEach((contact) => {
            console.log(contact.id);
          });
        }
      }
      return;
    }

    const response = await request(
      "GET",
      `/clients/${clientId}/contacts?page=${opts.page}`,
    );
    const contacts = response.data;
    contacts.forEach((contact) => {
      console.log(
        `${contact.id} - ${contact.name || contact.pushname || "Unknown"}`,
      );
    });

    const totalPages = Math.ceil(response.total / response.pageSize);
    console.log(
      `\nPage ${response.page} of ${totalPages} (${response.total} total)`,
    );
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
