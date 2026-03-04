require('dotenv').config();
const whatsapp = require('./whatsapp');

const WA_SESSION_PATH = process.env.WA_SESSION_PATH;

function initialize(sessionPath = WA_SESSION_PATH) {
    return whatsapp.createClient(sessionPath);
}

async function sendMessage(chatId, text) {
    return await whatsapp.sendTextMessage(chatId, text);
}

async function sendMedia(chatId, mediaPath, caption = null) {
    return await whatsapp.sendMediaMessage(chatId, mediaPath, caption);
}

async function sendMediaFromUrl(chatId, mediaUrl, caption = null) {
    return await whatsapp.sendMediaFromUrl(chatId, mediaUrl, caption);
}

async function getChat(chatId) {
    return await whatsapp.getChatById(chatId);
}

async function getContactList() {
    return await whatsapp.getContacts();
}

async function getChatList() {
    return await whatsapp.getChats();
}

function onIncomingMessage(handler) {
    whatsapp.onMessage(handler);
}

function onOutgoingMessage(handler) {
    whatsapp.onMessageCreate(handler);
}

function onDisconnect(handler) {
    whatsapp.onDisconnect(handler);
}

function isReady() {
    return whatsapp.isReady();
}

function getClient() {
    return whatsapp.getClient();
}

async function destroy() {
    return await whatsapp.destroy();
}

module.exports = {
    initialize,
    sendMessage,
    sendMedia,
    sendMediaFromUrl,
    getChat,
    getContactList,
    getChatList,
    onIncomingMessage,
    onOutgoingMessage,
    onDisconnect,
    isReady,
    getClient,
    destroy
};
