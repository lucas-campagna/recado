require('dotenv').config()

const { runCommands } = require('@recado/recado-core')

function writeSse(res, eventName, data) {
    res.write(`event: ${eventName}\n`)
    res.write(`data: ${JSON.stringify(data)}\n\n`)

    if (typeof res.flush === 'function') {
        res.flush()
    }
}

async function handler(req, res) {
    const body = req?.body || {}
    const { clientId, commands } = body
    const hasInit = Array.isArray(commands) && commands.some((command) => command?.type === 'init')

    if (!hasInit) {
        try {
            const result = await runCommands({ clientId, commands })
            res.status(200).json(result)
        } catch (err) {
            res.status(500).json({ error: err.message })
        }

        return
    }

    res.status(200)
    res.setHeader('Content-Type', 'text/event-stream')
    res.setHeader('Cache-Control', 'no-cache')
    res.setHeader('Connection', 'keep-alive')

    try {
        const result = await runCommands({
            clientId,
            commands,
            onEvent: (eventData) => {
                writeSse(res, eventData.type || 'event', eventData)
            },
        })

        writeSse(res, 'result', result)
        writeSse(res, 'done', { ok: true, clientId })
    } catch (err) {
        writeSse(res, 'error', { message: err.message, clientId })
    }

    res.end()
}

module.exports = {
    handler,
}
