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

async function runCommands({ clientId, commands, onError, onEvent }) {
    if (typeof clientId !== 'string' || clientId.trim() === '') {
        throw new Error('clientId must be a non-empty string')
    }

    validateCommands(commands)

    return await new Promise((resolve, reject) => {
        scheduler.enqueue(clientId, {
            commands,
            onError,
            onEvent,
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
