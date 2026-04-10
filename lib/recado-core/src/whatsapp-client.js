const { Client, MessageMedia } = require('whatsapp-web.js')
const { getAuthStrategy, getRuntimeBasePath } = require('./session')
const { log } = require('./logger')

function getChromeExecutablePath() {
    return (
        process.env.CHROME_EXECUTABLE_PATH ||
        process.env.BROWSER_PATH ||
        process.env.PUPPETEER_EXECUTABLE_PATH ||
        null
    )
}

function createPuppeteerOptions() {
    const args = [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
    ]

    const executablePath = getChromeExecutablePath()
    const cachePath = `${getRuntimeBasePath()}/.wwebjs_cache`

    return {
        headless: true,
        args,
        ...(executablePath ? { executablePath } : {}),
        userDataDir: undefined,
        cacheDirectory: cachePath,
    }
}

class ManagedWhatsAppClient {
    constructor(clientId, options = {}) {
        this.clientId = clientId
        this.client = null
        this.ready = false
        this.initializing = false
        this.provider = 'none'
        this.onEvent = options.onEvent || null
        this.readyPromise = null
        this.store = null
    }

    emitEvent(type, payload = {}) {
        if (typeof this.onEvent !== 'function') {
            return
        }

        try {
            this.onEvent({
                type,
                clientId: this.clientId,
                ...payload,
            })
        } catch {}
    }

    async ensureClientCreated() {
        if (this.client) {
            return this.client
        }

        const { authStrategy, provider } = getAuthStrategy(this.clientId)
        this.provider = provider
        this.store = authStrategy.store || null
        log('debug', 'client_created', {
            clientId: this.clientId,
        })

        this.client = new Client({
            authStrategy,
            puppeteer: createPuppeteerOptions(),
            webVersionCache: {
                type: 'local',
                path: `${getRuntimeBasePath()}/.wwebjs_cache`,
            },
        })

        this.client.on('qr', (qr) => {
            this.emitEvent('qr', { qr })
        })

        this.client.on('loading_screen', (percent, message) => {
            this.emitEvent('loading', { percent, message })
        })

        this.client.on('authenticated', () => {
            this.emitEvent('authenticated')
        })

        this.client.on('ready', () => {
            this.ready = true
            this.initializing = false
            log('debug', 'client_ready', {
                clientId: this.clientId,
            })
            this.emitEvent('ready', {
                provider: this.provider,
            })
        })

        this.client.on('disconnected', () => {
            this.ready = false
            this.initializing = false
            this.emitEvent('disconnected')
        })

        this.client.on('auth_failure', (message) => {
            this.ready = false
            this.initializing = false
            log('debug', 'client_auth_failure', {
                clientId: this.clientId,
            })
            this.emitEvent('auth_failure', {
                error: String(message || 'Authentication failed'),
            })
        })

        return this.client
    }

    async ensureReady() {
        await this.ensureClientCreated()

        if (this.isReady()) {
            return this.client
        }

        if (!this.readyPromise) {
            this.initializing = true
            log('debug', 'client_initializing', {
                clientId: this.clientId,
            })
            this.readyPromise = new Promise((resolve, reject) => {
                this.client.once('ready', () => {
                    resolve(this.client)
                })

                this.client.once('auth_failure', (message) => {
                    reject(new Error(`Authentication failed: ${message}`))
                })

                this.client
                    .initialize()
                    .catch((err) => reject(err))
            }).finally(() => {
                this.readyPromise = null
                this.initializing = false
            })
        }

        try {
            return await this.readyPromise
        } catch (err) {
            await this.destroy()
            throw err
        }
    }

    isReady() {
        return !!(this.client && this.ready && this.client.info)
    }

    isInitializing() {
        return this.initializing
    }

    hasClient() {
        return !!this.client
    }

    async sendMessage(chatId, content, options = {}) {
        if (!this.client || !this.isReady()) {
            throw new Error('WhatsApp client not ready')
        }

        let messageContent = content

        if (options.media) {
            let media
            if (options.media.startsWith('http')) {
                media = await MessageMedia.fromUrl(options.media)
            } else {
                media = MessageMedia.fromFilePath(options.media)
            }

            messageContent = media
        }

        return await this.client.sendMessage(chatId, messageContent, {
            caption: options.caption,
        })
    }

    getRawClient(options = {}) {
        const requireReady = options.requireReady !== false

        if (!this.client) {
            throw new Error('WhatsApp client not ready')
        }

        if (requireReady && !this.isReady()) {
            throw new Error('WhatsApp client not ready')
        }

        return this.client
    }

    async destroy() {
        if (this.client) {
            try {
                await this.client.destroy()
            } catch (err) {
                log('warn', 'Failed to destroy WhatsApp client cleanly', {
                    clientId: this.clientId,
                })
            }
        }

        this.client = null
        this.ready = false
        this.initializing = false

        if (this.store && typeof this.store.destroy === 'function') {
            try {
                await this.store.destroy()
            } catch (err) {
                log('warn', 'Failed to destroy remote store cleanly', {
                    clientId: this.clientId,
                })
            }
        }

        this.store = null
    }
}

module.exports = {
    ManagedWhatsAppClient,
}
