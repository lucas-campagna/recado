const crypto = require('crypto')
const { Scheduler } = require('./scheduler')

const scheduler = new Scheduler()

function validateCommands(commands) {
    if (!Array.isArray(commands)) {
        throw new Error('commands must be an array')
    }

    if (commands.length === 0) {
        throw new Error('commands array cannot be empty')
    }

    commands.forEach((command, index) => {
        if (!command || typeof command !== 'object') {
            throw new Error(`commands[${index}] must be an object`)
        }

        if (typeof command.type !== 'string' || command.type.trim() === '') {
            throw new Error(`commands[${index}].type must be a non-empty string`)
        }
    })
}

function normalizeClientId(clientId) {
    if (typeof clientId !== 'string') {
        return null
    }

    const value = clientId.trim()
    return value === '' ? null : value
}

async function runCommands({ clientId, commands, onError, onEvent }) {
    validateCommands(commands)

    const normalizedClientId = normalizeClientId(clientId)
    const shouldInit = !normalizedClientId
    const effectiveClientId = normalizedClientId || crypto.randomUUID()

    if (typeof onEvent === 'function' && shouldInit) {
        try {
            onEvent({
                type: 'client_assigned',
                clientId: effectiveClientId,
            })
        } catch {}
    }

    return await new Promise((resolve, reject) => {
        scheduler.enqueue(effectiveClientId, {
            commands,
            onError,
            onEvent,
            shouldInit,
            resolve,
            reject,
        })
    })
}

function getMetrics() {
    return scheduler.getMetrics()
}

async function shutdown() {
    await scheduler.shutdown()
}

module.exports = {
    runCommands,
    getMetrics,
    shutdown,
}
