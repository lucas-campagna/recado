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

    const matches = await client.pupPage.evaluate((targetName) => {
        const getChatName = (chat) => {
            if (!chat) {
                return null
            }

            if (typeof chat.formattedTitle === 'string') {
                return chat.formattedTitle
            }

            if (typeof chat.name === 'string') {
                return chat.name
            }

            if (typeof chat.__x_formattedTitle === 'string') {
                return chat.__x_formattedTitle
            }

            if (typeof chat.__x_name === 'string') {
                return chat.__x_name
            }

            if (typeof chat.contact?.formattedName === 'string') {
                return chat.contact.formattedName
            }

            if (typeof chat.contact?.name === 'string') {
                return chat.contact.name
            }

            return null
        }

        const getChatId = (chat) => {
            if (!chat || !chat.id) {
                return null
            }

            if (typeof chat.id === 'string') {
                return chat.id
            }

            if (typeof chat.id._serialized === 'string') {
                return chat.id._serialized
            }

            return null
        }

        const chats = window.require('WAWebCollections').Chat.getModelsArray()
        const matchedIds = []

        for (const chat of chats) {
            if (getChatName(chat) !== targetName) {
                continue
            }

            const chatId = getChatId(chat)
            if (!chatId) {
                continue
            }

            matchedIds.push(chatId)
            if (matchedIds.length > 1) {
                break
            }
        }

        return matchedIds
    }, chatName)

    if (!Array.isArray(matches) || matches.length === 0) {
        throw new Error(`No chat found with exact name: ${chatName}`)
    }

    if (matches.length > 1) {
        throw new Error(
            `Multiple chats found with exact name: ${chatName}. Refusing to send.`,
        )
    }

    const resolvedChatId = toSerializedChatId(matches[0])
    if (!resolvedChatId) {
        throw new Error(`Resolved chat id is invalid for chat name: ${chatName}`)
    }

    return {
        resolvedChatId,
        requestedChatName: chatName,
    }
}

function isGroupChatId(chatId) {
    return typeof chatId === 'string' && chatId.endsWith('@g.us')
}

async function inspectDestination(client, resolvedChatId) {
    let chat = null

    try {
        chat = await client.getChatById(resolvedChatId)
    } catch {}

    if (!chat) {
        return {
            chatId: resolvedChatId,
            name: null,
            exists: false,
            isGroup: isGroupChatId(resolvedChatId),
            isReadOnly: null,
            canSend: false,
            reason: 'Chat not found',
        }
    }

    const isGroup = !!chat.isGroup
    const isReadOnly = !!chat.isReadOnly
    const canSend = !(isGroup && isReadOnly)

    return {
        chatId: resolvedChatId,
        name: chat.name || null,
        exists: true,
        isGroup,
        isReadOnly,
        canSend,
        reason: canSend ? null : 'Group is read-only for this account',
    }
}

async function assertSendableDestination(client, resolvedChatId) {
    if (!isGroupChatId(resolvedChatId)) {
        return
    }

    const inspection = await inspectDestination(client, resolvedChatId)

    if (!inspection.exists) {
        throw new Error(`Group chat not found: ${resolvedChatId}`)
    }

    if (!inspection.isGroup) {
        throw new Error(`Chat is not a group: ${resolvedChatId}`)
    }

    if (inspection.isReadOnly) {
        throw new Error(`Group is read-only for this account: ${resolvedChatId}`)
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

function parseNonNegativeInteger(value, fallback, fieldName) {
    if (value === undefined || value === null || value === '') {
        return fallback
    }

    const parsed = Number(value)
    if (!Number.isInteger(parsed) || parsed < 0) {
        throw new Error(`${fieldName} must be a non-negative integer`)
    }

    return parsed
}

function parsePositiveInteger(value, fallback, fieldName) {
    if (value === undefined || value === null || value === '') {
        return fallback
    }

    const parsed = Number(value)
    if (!Number.isInteger(parsed) || parsed <= 0) {
        throw new Error(`${fieldName} must be a positive integer`)
    }

    return parsed
}

function parseOptionalBoolean(value, fallback, fieldName) {
    if (value === undefined || value === null) {
        return fallback
    }

    if (typeof value !== 'boolean') {
        throw new Error(`${fieldName} must be a boolean`)
    }

    return value
}

module.exports = {
    sendText: {
        execute: async (client, args = {}) => {
            const { resolvedChatId, requestedChatName } = await resolveChatDestination(
                client,
                args,
            )
            const text = requireString(args.text, 'args.text')
            const waitUntilMsgSent = parseOptionalBoolean(
                args.waitUntilMsgSent,
                true,
                'args.waitUntilMsgSent',
            )

            await assertSendableDestination(client, resolvedChatId)

            const message = await client.sendMessage(resolvedChatId, text, {
                waitUntilMsgSent,
            })
            return mergeMessageSummary(message, {
                requestedChatName,
                resolvedChatId,
                waitUntilMsgSent,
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
            const waitUntilMsgSent = parseOptionalBoolean(
                args.waitUntilMsgSent,
                true,
                'args.waitUntilMsgSent',
            )

            await assertSendableDestination(client, resolvedChatId)

            const media = await MessageMedia.fromUrl(mediaUrl)
            const message = await client.sendMessage(resolvedChatId, media, {
                caption,
                waitUntilMsgSent,
            })
            return mergeMessageSummary(message, {
                requestedChatName,
                resolvedChatId,
                waitUntilMsgSent,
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
            const waitUntilMsgSent = parseOptionalBoolean(
                args.waitUntilMsgSent,
                true,
                'args.waitUntilMsgSent',
            )

            await assertSendableDestination(client, resolvedChatId)

            const media = MessageMedia.fromFilePath(mediaPath)
            const message = await client.sendMessage(resolvedChatId, media, {
                caption,
                waitUntilMsgSent,
            })
            return mergeMessageSummary(message, {
                requestedChatName,
                resolvedChatId,
                waitUntilMsgSent,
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

    findChatIds: {
        execute: async (client, args = {}) => {
            const chatName = requireString(args.chatName, 'args.chatName')
            const offset = parseNonNegativeInteger(
                args.offset ?? args.index,
                0,
                'args.offset (or args.index)',
            )
            const rawLimit = parsePositiveInteger(
                args.limit ?? args.size,
                100,
                'args.limit (or args.size)',
            )
            const limit = Math.min(rawLimit, 500)

            const result = await client.pupPage.evaluate(
                ({ targetName, requestedOffset, requestedLimit }) => {
                    const getChatName = (chat) => {
                        if (!chat) {
                            return null
                        }

                        if (typeof chat.formattedTitle === 'string') {
                            return chat.formattedTitle
                        }

                        if (typeof chat.name === 'string') {
                            return chat.name
                        }

                        if (typeof chat.__x_formattedTitle === 'string') {
                            return chat.__x_formattedTitle
                        }

                        if (typeof chat.__x_name === 'string') {
                            return chat.__x_name
                        }

                        if (typeof chat.contact?.formattedName === 'string') {
                            return chat.contact.formattedName
                        }

                        if (typeof chat.contact?.name === 'string') {
                            return chat.contact.name
                        }

                        return null
                    }

                    const getChatId = (chat) => {
                        if (!chat || !chat.id) {
                            return null
                        }

                        if (typeof chat.id === 'string') {
                            return chat.id
                        }

                        if (typeof chat.id._serialized === 'string') {
                            return chat.id._serialized
                        }

                        return null
                    }

                    const isGroupChat = (chat) => {
                        return !!(
                            chat?.isGroup ||
                            chat?.__x_isGroup ||
                            chat?.groupMetadata ||
                            chat?.__x_groupMetadata
                        )
                    }

                    const chats = window.require('WAWebCollections').Chat.getModelsArray()
                    const totalChats = chats.length
                    const offset = Math.min(Math.max(requestedOffset, 0), totalChats)
                    const end = Math.min(offset + requestedLimit, totalChats)
                    const matches = []

                    for (let i = offset; i < end; i += 1) {
                        const chat = chats[i]
                        if (getChatName(chat) !== targetName) {
                            continue
                        }

                        const chatId = getChatId(chat)
                        if (!chatId) {
                            continue
                        }

                        matches.push({
                            chatId,
                            name: targetName,
                            isGroup: isGroupChat(chat),
                        })
                    }

                    return {
                        totalChats,
                        offset,
                        limit: requestedLimit,
                        scanned: end - offset,
                        hasMore: end < totalChats,
                        nextOffset: end < totalChats ? end : null,
                        matches,
                    }
                },
                {
                    targetName: chatName,
                    requestedOffset: offset,
                    requestedLimit: limit,
                },
            )

            return {
                chatName,
                ...result,
            }
        },
    },

    checkDestination: {
        execute: async (client, args = {}) => {
            const { resolvedChatId, requestedChatName } = await resolveChatDestination(
                client,
                args,
            )

            const inspection = await inspectDestination(client, resolvedChatId)

            return {
                requestedChatName,
                resolvedChatId,
                ...inspection,
            }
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
