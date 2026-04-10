const LEVELS = {
    error: 0,
    warn: 1,
    info: 2,
    debug: 3,
}

function getConfiguredLevel() {
    const value = String(process.env.LOG_LEVEL || 'info').toLowerCase()
    return LEVELS[value] !== undefined ? value : 'info'
}

function shouldLog(level) {
    return LEVELS[level] <= LEVELS[getConfiguredLevel()]
}

function serializeMetadata(metadata) {
    if (!metadata || Object.keys(metadata).length === 0) {
        return ''
    }

    try {
        return ` ${JSON.stringify(metadata)}`
    } catch {
        return ''
    }
}

function log(level, message, metadata = {}) {
    if (!shouldLog(level)) {
        return
    }

    const timestamp = new Date().toISOString()
    const line = `${timestamp} [${level.toUpperCase()}] ${message}${serializeMetadata(metadata)}`

    if (level === 'error') {
        console.error(line)
        return
    }

    if (level === 'warn') {
        console.warn(line)
        return
    }

    console.log(line)
}

module.exports = {
    log,
    shouldLog,
}
