require('dotenv').config()

const { runCommands } = require('@recado/recado-core')

const awslambda = globalThis.awslambda

function parseEvent(event = {}) {
    if (event.body) {
        try {
            return typeof event.body === 'string' ? JSON.parse(event.body) : event.body
        } catch {
            throw new Error('Invalid JSON body')
        }
    }

    return event
}

function isClientIdMissing(clientId) {
    return typeof clientId !== 'string' || clientId.trim() === ''
}

function writeSse(responseStream, eventName, data) {
    responseStream.write(`event: ${eventName}\n`)
    responseStream.write(`data: ${JSON.stringify(data)}\n\n`)
}

async function runJson(payload) {
    const { clientId, commands } = payload

    try {
        const result = await runCommands({ clientId, commands })
        return {
            statusCode: 200,
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(result),
        }
    } catch (err) {
        return {
            statusCode: 500,
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ error: err.message }),
        }
    }
}

exports.handler = async (event) => {
    const payload = parseEvent(event)
    if (isClientIdMissing(payload.clientId)) {
        return {
            statusCode: 400,
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                error: 'CLIENT_ID is required for JSON mode. Use streamHandler for init flow.',
            }),
        }
    }

    return await runJson(payload)
}

const streamHandler =
    awslambda && typeof awslambda.streamifyResponse === 'function'
        ? awslambda.streamifyResponse(async (event, responseStream) => {
              const payload = parseEvent(event)
              const { clientId, commands } = payload
              const shouldInitFlow = isClientIdMissing(clientId)

              if (!shouldInitFlow) {
                  const json = await runJson(payload)
                  responseStream.setContentType('application/json')
                  responseStream.write(json.body)
                  responseStream.end()
                  return
              }

              responseStream.setContentType('text/event-stream')

              try {
                  const result = await runCommands({
                      clientId,
                      commands,
                      onEvent: (eventData) => {
                          writeSse(responseStream, eventData.type || 'event', eventData)
                      },
                  })

                  writeSse(responseStream, 'result', result)
                  writeSse(responseStream, 'done', { ok: true, clientId: result.clientId })
              } catch (err) {
                  writeSse(responseStream, 'error', { message: err.message, clientId })
              }

              responseStream.end()
          })
        : async () => {
              return {
                  statusCode: 500,
                  headers: {
                      'Content-Type': 'application/json',
                  },
                  body: JSON.stringify({
                      error: 'AWS streamifyResponse is only available in Lambda runtime',
                  }),
              }
          }

exports.streamHandler = streamHandler
