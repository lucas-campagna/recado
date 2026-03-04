const { Client, LocalAuth, MessageMedia } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');

let client = null;

function createClient(sessionPath = null) {
    const authStrategy = sessionPath 
        ? new LocalAuth({ dataPath: sessionPath })
        : new LocalAuth();

    client = new Client({
        authStrategy,
        puppeteer: {
            headless: true,
            args: ['--no-sandbox', '--disable-setuid-sandbox']
        }
    });

    client.on('qr', (qr) => {
        console.log('\n📱 Scan this QR code with WhatsApp:\n');
        qrcode.generate(qr, { small: true });
        console.log('\n');
    });

    client.on('ready', () => {
        console.log('✅ WhatsApp client is ready!');
    });

    client.on('authenticated', () => {
        console.log('✅ Authenticated successfully');
    });

    client.on('auth_failure', (msg) => {
        console.error('❌ Authentication failed:', msg);
    });

    client.on('disconnected', (reason) => {
        console.log('❌ Client disconnected:', reason);
    });

    return client;
}

async function sendMessage(chatId, content, options = {}) {
    if (!client) {
        throw new Error('WhatsApp client not initialized. Call createClient() first.');
    }

    if (!client.info) {
        throw new Error('WhatsApp client not ready. Wait for "ready" event.');
    }

    let messageContent = content;

    if (options.media) {
        let media;
        if (options.media.startsWith('http')) {
            media = await MessageMedia.fromUrl(options.media);
        } else {
            media = MessageMedia.fromFilePath(options.media);
        }
        messageContent = media;
    }

    return await client.sendMessage(chatId, messageContent, {
        caption: options.caption
    });
}

async function sendTextMessage(chatId, text) {
    return await sendMessage(chatId, text);
}

async function sendMediaMessage(chatId, mediaPath, caption = null) {
    return await sendMessage(chatId, '', { media: mediaPath, caption });
}

async function sendMediaFromUrl(chatId, mediaUrl, caption = null) {
    return await sendMessage(chatId, '', { media: mediaUrl, caption });
}

async function getChatById(chatId) {
    if (!client) {
        throw new Error('WhatsApp client not initialized.');
    }
    return await client.getChatById(chatId);
}

async function getContacts() {
    if (!client) {
        throw new Error('WhatsApp client not initialized.');
    }
    return await client.getContacts();
}

async function getChats() {
    if (!client) {
        throw new Error('WhatsApp client not initialized.');
    }
    return await client.getChats();
}

function onMessage(handler) {
    if (!client) {
        throw new Error('WhatsApp client not initialized.');
    }
    client.on('message', handler);
}

function onMessageCreate(handler) {
    if (!client) {
        throw new Error('WhatsApp client not initialized.');
    }
    client.on('message_create', handler);
}

function onDisconnect(handler) {
    if (!client) {
        throw new Error('WhatsApp client not initialized.');
    }
    client.on('disconnected', handler);
}

function isReady() {
    return client && client.info;
}

function getClient() {
    return client;
}

async function destroy() {
    if (client) {
        await client.destroy();
        client = null;
    }
}

module.exports = {
    createClient,
    sendMessage,
    sendTextMessage,
    sendMediaMessage,
    sendMediaFromUrl,
    getChatById,
    getContacts,
    getChats,
    onMessage,
    onMessageCreate,
    onDisconnect,
    isReady,
    getClient,
    destroy
};
