function createMetricsState() {
    return {
        jobsEnqueued: 0,
        jobsStarted: 0,
        jobsSucceeded: 0,
        jobsFailed: 0,
        commandsSucceeded: 0,
        commandsFailed: 0,
        activeClients: 0,
        pendingClients: 0,
        queuedJobs: 0,
    }
}

class MetricsCollector {
    constructor() {
        this.state = createMetricsState()
    }

    increment(key, by = 1) {
        this.state[key] = (this.state[key] || 0) + by
    }

    set(key, value) {
        this.state[key] = value
    }

    snapshot() {
        return {
            ...this.state,
        }
    }
}

module.exports = {
    MetricsCollector,
}
