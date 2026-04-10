const { ClientManager } = require('./client-manager')
const commandHandlers = require('./commands')
const { MetricsCollector } = require('./metrics')
const { log } = require('./logger')
const { sessionExists } = require('./session')

function getMaxClients() {
    const parsed = Number(process.env.MAX_CLIENTS || '2')
    if (!Number.isFinite(parsed) || parsed <= 0) {
        return 2
    }

    return Math.floor(parsed)
}

class Scheduler {
    constructor() {
        this.maxClients = getMaxClients()
        this.activeClients = 0
        this.clientQueues = new Map()
        this.pendingClients = []
        this.clientManager = new ClientManager()
        this.metrics = new MetricsCollector()
        this.nextJobId = 1
    }

    updateQueueMetrics() {
        const queuedJobs = [...this.clientQueues.values()].reduce(
            (sum, queue) => sum + queue.length,
            0,
        )

        this.metrics.set('activeClients', this.activeClients)
        this.metrics.set('pendingClients', this.pendingClients.length)
        this.metrics.set('queuedJobs', queuedJobs)
    }

    getMetrics() {
        this.updateQueueMetrics()
        return this.metrics.snapshot()
    }

    createJob(clientId, input) {
        return {
            ...input,
            id: this.nextJobId++,
            enqueuedAt: Date.now(),
            clientId,
        }
    }

    enqueue(clientId, job) {
        const wrappedJob = this.createJob(clientId, job)

        if (!this.clientQueues.has(clientId)) {
            this.clientQueues.set(clientId, [])
            this.pendingClients.push(clientId)
        }

        this.clientQueues.get(clientId).push(wrappedJob)
        this.metrics.increment('jobsEnqueued')
        this.updateQueueMetrics()

        log('debug', 'job_enqueued', {
            clientId,
        })

        this.pump()
    }

    getCommandDefinition(commandType) {
        const definition = commandHandlers[commandType]
        if (!definition || typeof definition.execute !== 'function') {
            return null
        }

        return {
            requiresReady: definition.requiresReady !== false,
            execute: definition.execute,
        }
    }

    createCommandContext(clientId, commandType, index, managedClient, onEvent) {
        return {
            commandType,
            index,
            emit: (event) => {
                if (typeof onEvent !== 'function') {
                    return
                }

                try {
                    onEvent({
                        clientId,
                        commandType,
                        ...event,
                    })
                } catch {}
            },
            ensureReady: async () => await managedClient.ensureReady(),
            sessionExists: async () => await sessionExists(clientId),
            getState: () => ({
                clientId,
                provider: managedClient.provider,
                ready: managedClient.isReady(),
                initializing: managedClient.isInitializing(),
            }),
        }
    }

    async runJob(clientId, job) {
        const responses = []
        let globalError = null

        this.metrics.increment('jobsStarted')
        log('debug', 'job_started', {
            clientId,
        })

        let managedClient = null

        try {
            managedClient = this.clientManager.createClient(clientId, {
                onEvent: job.onEvent,
            })
            log('debug', 'client_acquired', {
                clientId,
            })

            await managedClient.ensureClientCreated()

            if (job.shouldInit) {
                await managedClient.ensureReady()
            }

            for (const [index, command] of job.commands.entries()) {
                const commandDefinition = this.getCommandDefinition(command.type)
                if (!commandDefinition) {
                    const err = new Error(`Unknown command type: ${command.type}`)
                    await this.handleCommandError(command, err)
                    throw err
                }

                try {
                    log('debug', 'command_started', {
                        clientId,
                        commandType: command.type,
                    })

                    if (commandDefinition.requiresReady) {
                        await managedClient.ensureReady()
                    }

                    const client = managedClient.getRawClient({
                        requireReady: commandDefinition.requiresReady,
                    })

                    const result = await commandDefinition.execute(
                        client,
                        command.args,
                        this.createCommandContext(
                            clientId,
                            command.type,
                            index,
                            managedClient,
                            job.onEvent,
                        ),
                    )

                    responses.push({ ok: true, type: command.type, result })
                    this.metrics.increment('commandsSucceeded')
                    log('debug', 'command_ok', {
                        clientId,
                        commandType: command.type,
                    })
                } catch (err) {
                    this.metrics.increment('commandsFailed')
                    log('debug', 'command_error', {
                        clientId,
                        commandType: command.type,
                    })
                    await this.handleCommandError(command, err)
                    throw err
                }
            }
        } catch (err) {
            globalError = err
            this.metrics.increment('jobsFailed')
            log('debug', 'job_failed', {
                clientId,
            })

            if (typeof job.onError === 'function') {
                try {
                    await job.onError(err)
                } catch {
                    log('error', 'runCommands onError hook failed')
                }
            }
        } finally {
            await this.clientManager.destroyClient(managedClient)
        }

        if (globalError) {
            job.reject(globalError)
            return
        }

        this.metrics.increment('jobsSucceeded')
        log('debug', 'job_finished', {
            clientId,
        })

        job.resolve({
            clientId,
            results: responses,
        })
    }

    async handleCommandError(command, err) {
        if (typeof command.onError !== 'function') {
            return
        }

        try {
            await command.onError(err)
        } catch {
            log('error', 'Command onError hook failed')
        }
    }

    pump() {
        while (this.activeClients < this.maxClients && this.pendingClients.length > 0) {
            const clientId = this.pendingClients.shift()
            const queue = this.clientQueues.get(clientId)

            if (!queue || queue.length === 0) {
                this.clientQueues.delete(clientId)
                continue
            }

            const job = queue.shift()
            this.activeClients += 1
            this.updateQueueMetrics()

            this.runJob(clientId, job)
                .catch((err) => {
                    job.reject(err)
                })
                .finally(() => {
                    this.activeClients -= 1

                    const remainingQueue = this.clientQueues.get(clientId)
                    if (remainingQueue && remainingQueue.length > 0) {
                        this.pendingClients.push(clientId)
                    } else {
                        this.clientQueues.delete(clientId)
                    }

                    this.updateQueueMetrics()
                    log('debug', 'client_released', {
                        clientId,
                    })
                    this.pump()
                })
        }
    }

    async shutdown() {
        await this.clientManager.destroyAll()
    }
}

module.exports = {
    Scheduler,
}
