const fs = require('fs')
const path = require('path')
const { RemoteAuth } = require('whatsapp-web.js')
const { createRemoteStore } = require('./stores')

function getRuntimeBasePath() {
    return process.env.RECADO_RUNTIME_PATH || '/tmp/recado'
}

function getSessionsRoot() {
    return path.join(getRuntimeBasePath(), 'sessions')
}

function getSessionPath(clientId) {
    return path.join(getSessionsRoot(), clientId)
}

function getSessionName(clientId) {
    return `RemoteAuth-${clientId}`
}

function getUserDataDir(clientId) {
    return path.join(getSessionPath(clientId), getSessionName(clientId))
}

function removePathIfExists(filePath) {
    try {
        fs.rmSync(filePath, { force: true })
    } catch {}
}

function cleanStaleChromiumLocks(clientId) {
    const profileDir = getUserDataDir(clientId)
    if (!fs.existsSync(profileDir)) {
        return
    }

    const singletonLockPath = path.join(profileDir, 'SingletonLock')
    const singletonSocketPath = path.join(profileDir, 'SingletonSocket')
    const singletonCookiePath = path.join(profileDir, 'SingletonCookie')

    if (!fs.existsSync(singletonLockPath)) {
        return
    }

    let lockTarget = ''
    try {
        lockTarget = fs.readlinkSync(singletonLockPath)
    } catch {
        removePathIfExists(singletonLockPath)
        removePathIfExists(singletonSocketPath)
        removePathIfExists(singletonCookiePath)
        return
    }

    const pid = Number(lockTarget.split('-').pop())

    if (!Number.isInteger(pid) || pid <= 0) {
        removePathIfExists(singletonLockPath)
        removePathIfExists(singletonSocketPath)
        removePathIfExists(singletonCookiePath)
        return
    }

    const pidPath = path.join('/proc', String(pid))
    const socketPath = (() => {
        try {
            return fs.readlinkSync(singletonSocketPath)
        } catch {
            return null
        }
    })()

    const pidAlive = fs.existsSync(pidPath)
    const socketAlive = socketPath ? fs.existsSync(socketPath) : false

    if (!pidAlive || !socketAlive) {
        removePathIfExists(singletonLockPath)
        removePathIfExists(singletonSocketPath)
        removePathIfExists(singletonCookiePath)
    }
}

function localSessionExistsSync(clientId) {
    return fs.existsSync(getUserDataDir(clientId))
}

async function sessionExists(clientId) {
    if (localSessionExistsSync(clientId)) {
        return {
            exists: true,
            source: 'local',
            sessionKey: path.join(getSessionPath(clientId), getSessionName(clientId)),
        }
    }

    const { store, provider } = createRemoteStore()
    const sessionKey = path.join(getSessionPath(clientId), getSessionName(clientId))

    try {
        if (provider === 'none') {
            return {
                exists: false,
                source: null,
                sessionKey,
            }
        }

        const exists = await store.sessionExists({ session: sessionKey })

        return {
            exists: !!exists,
            source: exists ? provider : null,
            sessionKey,
        }
    } finally {
        if (typeof store.destroy === 'function') {
            try {
                await store.destroy()
            } catch {}
        }
    }
}

function getAuthStrategy(clientId) {
    const sessionPath = getSessionPath(clientId)
    const { store, provider } = createRemoteStore()

    if (localSessionExistsSync(clientId)) {
        cleanStaleChromiumLocks(clientId)
    }

    return {
        authStrategy: new RemoteAuth({
            store,
            clientId,
            dataPath: sessionPath,
            backupSyncIntervalMs: 60_000,
        }),
        provider,
    }
}

module.exports = {
    getRuntimeBasePath,
    getSessionPath,
    getSessionName,
    getUserDataDir,
    localSessionExistsSync,
    sessionExists,
    cleanStaleChromiumLocks,
    getAuthStrategy,
}
