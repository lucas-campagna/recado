const { MessageMedia } = require('whatsapp-web.js')

function requireString(value, fieldName) {
    if (typeof value !== 'string' || value.trim() === '') {
        throw new Error(`Expected non-empty string for ${fieldName}`)
    }

    return value
}

function toMessageSummary(message) {
    return {
        id: message?.id?._serialized || null,
        from: message?.from || null,
        to: message?.to || null,
        timestamp: message?.timestamp || null,
        body: message?.body || null,
    }
}

module.exports = {
    sendText: {
        execute: async (client, args = {}) => {
            const chatId = requireString(args.chatId, 'args.chatId')
            const text = requireString(args.text, 'args.text')

            const message = await client.sendMessage(chatId, text)
            return toMessageSummary(message)
        },
    },

    sendMediaUrl: {
        execute: async (client, args = {}) => {
            const chatId = requireString(args.chatId, 'args.chatId')
            const mediaUrl = requireString(args.mediaUrl, 'args.mediaUrl')
            const caption = typeof args.caption === 'string' ? args.caption : undefined

            const media = await MessageMedia.fromUrl(mediaUrl)
            const message = await client.sendMessage(chatId, media, { caption })
            return toMessageSummary(message)
        },
    },

    sendMediaFile: {
        execute: async (client, args = {}) => {
            const chatId = requireString(args.chatId, 'args.chatId')
            const mediaPath = requireString(args.mediaPath, 'args.mediaPath')
            const caption = typeof args.caption === 'string' ? args.caption : undefined

            const media = MessageMedia.fromFilePath(mediaPath)
            const message = await client.sendMessage(chatId, media, { caption })
            return toMessageSummary(message)
        },
    },

    getChats: {
        execute: async (client) => {
            const chats = await client.getChats()
            return chats.map((chat) => ({
                id: chat.id?._serialized || null,
                name: chat.name || null,
                unreadCount: chat.unreadCount || 0,
                isGroup: !!chat.isGroup,
            }))
        },
    },

    getContacts: {
        execute: async (client) => {
            const contacts = await client.getContacts()
            return contacts.map((contact) => ({
                id: contact.id?._serialized || null,
                name: contact.name || null,
                pushname: contact.pushname || null,
                number: contact.number || null,
            }))
        },
    },

    status: {
        requiresReady: false,
        execute: async (_client, _args, context) => {
            const state = context.getState()
            const session = await context.sessionExists()

            return {
                clientId: state.clientId,
                provider: state.provider,
                ready: state.ready,
                initializing: state.initializing,
                hasSession: !!session.exists,
                sessionSource: session.source,
            }
        },
    },

    init: {
        requiresReady: false,
        execute: async (_client, _args, context) => {
            await context.ensureReady()
            const state = context.getState()
            if (!state.ready) {
                throw new Error('Client failed to initialize')
            }

            return {
                clientId: state.clientId,
                ready: true,
                provider: state.provider,
            }
        },
    },
}
