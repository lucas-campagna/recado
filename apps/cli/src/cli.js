#!/usr/bin/env node

require('dotenv').config()

const path = require('path')
const qrcode = require('qrcode-terminal')
const { runCommands, shutdown } = require('@recado/recado-core')

function getCommandFilePath() {
    const maybePath = process.argv[2]
    if (!maybePath) {
        throw new Error('Usage: recado <commands-file.js>')
    }

    return path.resolve(process.cwd(), maybePath)
}

async function main() {
    const clientId = process.env.CLIENT_ID || undefined

    const commandFilePath = getCommandFilePath()
    const loaded = require(commandFilePath)

    if (!Array.isArray(loaded)) {
        throw new Error('Commands file must export an array at root')
    }

    const result = await runCommands({
        clientId,
        commands: loaded,
        onEvent: (event) => {
            if (event.type === 'qr' && typeof event.qr === 'string') {
                console.log('Scan this QR code with your WhatsApp app:\n')
                qrcode.generate(event.qr, { small: true })
                console.log('\nWaiting for scan... (scan again if expired)\n')
                return
            }

            if (event.type === 'client_assigned') {
                console.log(`🆔 Assigned CLIENT_ID: ${event.clientId}`)
                return
            }

            if (event.type === 'ready') {
                console.log('✅ Client connected and ready!')
                return
            }

            if (event.type === 'auth_failure') {
                console.error(`❌ Auth failure: ${event.error || 'unknown error'}`)
                return
            }
        },
        onError: async (err) => {
            console.error('❌ runCommands failed:', err.message)
        },
    })

    console.log(JSON.stringify(result, null, 4))
}

main()
    .catch((err) => {
        console.error(`❌ CLI error: ${err.message}`)
        process.exitCode = 1
    })
    .finally(async () => {
        await shutdown()
        process.exit(process.exitCode || 0)
    })
