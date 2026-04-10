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

function toSerializedChatId(value) {
    if (!value) {
        return null
    }

    if (typeof value === 'string') {
        return value
    }

    if (typeof value._serialized === 'string') {
        return value._serialized
    }

    return null
}

function mergeMessageSummary(message, metadata = {}) {
    return {
        ...toMessageSummary(message),
        ...metadata,
    }
}

async function resolveChatDestination(client, args = {}) {
    if (typeof args.chatId === 'string' && args.chatId.trim() !== '') {
        return {
            resolvedChatId: args.chatId,
            requestedChatName: null,
        }
    }

    const chatName = requireString(args.chatName, 'args.chatName')
    const chats = await client.getChats()
    const matches = chats.filter((chat) => chat.name === chatName)

    if (matches.length === 0) {
        throw new Error(`No chat found with exact name: ${chatName}`)
    }

    if (matches.length > 1) {
        throw new Error(
            `Multiple chats found with exact name: ${chatName}. Refusing to send.`,
        )
    }

    const resolvedChatId = toSerializedChatId(matches[0].id)
    if (!resolvedChatId) {
        throw new Error(`Resolved chat id is invalid for chat name: ${chatName}`)
    }

    return {
        resolvedChatId,
        requestedChatName: chatName,
    }
}

function toSerializedWid(value) {
    if (!value) {
        return null
    }

    if (typeof value === 'string') {
        return value
    }

    if (typeof value._serialized === 'string') {
        return value._serialized
    }

    return null
}

function toCusNumber(value) {
    if (typeof value !== 'string') {
        return null
    }

    if (value.endsWith('@c.us')) {
        return value
    }

    if (value.endsWith('@s.whatsapp.net')) {
        return `${value.split('@')[0]}@c.us`
    }

    return null
}

module.exports = {
    sendText: {
        execute: async (client, args = {}) => {
            const { resolvedChatId, requestedChatName } = await resolveChatDestination(
                client,
                args,
            )
            const text = requireString(args.text, 'args.text')

            const message = await client.sendMessage(resolvedChatId, text)
            return mergeMessageSummary(message, {
                requestedChatName,
                resolvedChatId,
            })
        },
    },

    sendMediaUrl: {
        execute: async (client, args = {}) => {
            const { resolvedChatId, requestedChatName } = await resolveChatDestination(
                client,
                args,
            )
            const mediaUrl = requireString(args.mediaUrl, 'args.mediaUrl')
            const caption = typeof args.caption === 'string' ? args.caption : undefined

            const media = await MessageMedia.fromUrl(mediaUrl)
            const message = await client.sendMessage(resolvedChatId, media, { caption })
            return mergeMessageSummary(message, {
                requestedChatName,
                resolvedChatId,
            })
        },
    },

    sendMediaFile: {
        execute: async (client, args = {}) => {
            const { resolvedChatId, requestedChatName } = await resolveChatDestination(
                client,
                args,
            )
            const mediaPath = requireString(args.mediaPath, 'args.mediaPath')
            const caption = typeof args.caption === 'string' ? args.caption : undefined

            const media = MessageMedia.fromFilePath(mediaPath)
            const message = await client.sendMessage(resolvedChatId, media, { caption })
            return mergeMessageSummary(message, {
                requestedChatName,
                resolvedChatId,
            })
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
        execute: async (client, _args, context) => {
            const state = context.getState()
            const session = await context.sessionExists()
            const wid = toSerializedWid(client?.info?.wid)

            let cusNumber = toCusNumber(wid)
            if (!cusNumber && wid) {
                try {
                    const [resolved] = await client.getContactLidAndPhone([wid])
                    cusNumber = toCusNumber(resolved?.pn)
                } catch {}
            }

            return {
                clientId: state.clientId,
                provider: state.provider,
                ready: state.ready,
                initializing: state.initializing,
                hasSession: !!session.exists,
                sessionSource: session.source,
                wid,
                cusNumber,
                phoneNumber: cusNumber ? cusNumber.replace('@c.us', '') : null,
            }
        },
    },

}
