const fs = require('fs')
const path = require('path')
const { Storage } = require('@google-cloud/storage')

class GcsSessionStore {
    constructor({ bucketName, prefix = 'whatsapp-sessions/' }) {
        if (!bucketName) {
            throw new Error('GcsSessionStore requires GCS_BUCKET_NAME')
        }

        this.bucketName = bucketName
        this.prefix = prefix
        this.storage = new Storage()
        this.bucket = this.storage.bucket(bucketName)
    }

    getKey(sessionName) {
        return path.posix.join(this.prefix, `${sessionName}.zip`)
    }

    async sessionExists({ session }) {
        const sessionName = path.basename(session)
        const key = this.getKey(sessionName)
        const file = this.bucket.file(key)
        const [exists] = await file.exists()
        return exists
    }

    async extract({ session, path: outputPath }) {
        const sessionName = path.basename(session)
        const key = this.getKey(sessionName)

        await fs.promises.mkdir(path.dirname(outputPath), { recursive: true })
        await this.bucket.file(key).download({ destination: outputPath })

        return true
    }

    async save({ session }) {
        const sessionName = path.basename(session)
        const key = this.getKey(sessionName)
        const zipPath = `${session}.zip`

        await this.bucket.upload(zipPath, {
            destination: key,
            contentType: 'application/zip',
        })

        return true
    }

    async delete({ session }) {
        const sessionName = path.basename(session)
        const key = this.getKey(sessionName)
        await this.bucket.file(key).delete({ ignoreNotFound: true })
        return true
    }

    async destroy() {}
}

function isGcsConfigured() {
    return !!process.env.GCS_BUCKET_NAME
}

module.exports = {
    GcsSessionStore,
    isGcsConfigured,
}
