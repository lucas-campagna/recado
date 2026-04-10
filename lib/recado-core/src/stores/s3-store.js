const fs = require('fs')
const path = require('path')
const {
    S3Client,
    HeadObjectCommand,
    GetObjectCommand,
    PutObjectCommand,
    DeleteObjectCommand,
} = require('@aws-sdk/client-s3')

class S3SessionStore {
    constructor({ bucketName, prefix = 'whatsapp-sessions/' }) {
        if (!bucketName) {
            throw new Error('S3SessionStore requires BUCKET_NAME')
        }

        this.bucketName = bucketName
        this.prefix = prefix
        this.client = new S3Client({
            region: process.env.AWS_REGION,
            credentials:
                process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY
                    ? {
                          accessKeyId: process.env.AWS_ACCESS_KEY_ID,
                          secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
                      }
                    : undefined,
        })
    }

    getKey(sessionName) {
        return path.posix.join(this.prefix, `${sessionName}.zip`)
    }

    async sessionExists({ session }) {
        const sessionName = path.basename(session)
        const key = this.getKey(sessionName)

        try {
            await this.client.send(
                new HeadObjectCommand({
                    Bucket: this.bucketName,
                    Key: key,
                }),
            )
            return true
        } catch {
            return false
        }
    }

    async extract({ session, path: outputPath }) {
        const sessionName = path.basename(session)
        const key = this.getKey(sessionName)

        const result = await this.client.send(
            new GetObjectCommand({
                Bucket: this.bucketName,
                Key: key,
            }),
        )

        if (!result.Body) {
            throw new Error(`S3 did not return file body for session ${sessionName}`)
        }

        await fs.promises.mkdir(path.dirname(outputPath), { recursive: true })

        await new Promise((resolve, reject) => {
            const write = fs.createWriteStream(outputPath)
            result.Body.pipe(write)
            result.Body.on('error', reject)
            write.on('error', reject)
            write.on('finish', resolve)
        })

        return true
    }

    async save({ session }) {
        const sessionName = path.basename(session)
        const key = this.getKey(sessionName)
        const zipPath = `${session}.zip`

        await this.client.send(
            new PutObjectCommand({
                Bucket: this.bucketName,
                Key: key,
                Body: fs.createReadStream(zipPath),
                ContentType: 'application/zip',
            }),
        )

        return true
    }

    async delete({ session }) {
        const sessionName = path.basename(session)
        const key = this.getKey(sessionName)

        await this.client.send(
            new DeleteObjectCommand({
                Bucket: this.bucketName,
                Key: key,
            }),
        )

        return true
    }

    async destroy() {
        this.client.destroy()
    }
}

function isS3Configured() {
    return !!(process.env.AWS_REGION && process.env.BUCKET_NAME)
}

module.exports = {
    S3SessionStore,
    isS3Configured,
}
