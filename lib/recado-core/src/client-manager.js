const { ManagedWhatsAppClient } = require('./whatsapp-client')
const { log } = require('./logger')

class ClientManager {
    constructor() {
        this.activeClients = new Set()
    }

    createClient(clientId, options = {}) {
        const client = new ManagedWhatsAppClient(clientId, options)
        this.activeClients.add(client)
        return client
    }

    async destroyClient(client) {
        if (!client) {
            return
        }

        try {
            await client.destroy()
        } finally {
            this.activeClients.delete(client)
        }
    }

    async destroyAll() {
        const clients = [...this.activeClients]
        for (const client of clients) {
            try {
                await this.destroyClient(client)
            } catch (err) {
                log('warn', 'Failed to destroy active client')
            }
        }
    }
}

module.exports = {
    ClientManager,
}
