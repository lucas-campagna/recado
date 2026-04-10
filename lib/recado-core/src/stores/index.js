const { createNoopStore } = require('./noop-store')
const { S3SessionStore, isS3Configured } = require('./s3-store')
const { GcsSessionStore, isGcsConfigured } = require('./gcs-store')

function createRemoteStore() {
    if (isS3Configured()) {
        return {
            store: new S3SessionStore({
                bucketName: process.env.BUCKET_NAME,
                prefix: process.env.RECADO_SESSION_PREFIX || 'whatsapp-sessions/',
            }),
            provider: 's3',
        }
    }

    if (isGcsConfigured()) {
        return {
            store: new GcsSessionStore({
                bucketName: process.env.GCS_BUCKET_NAME,
                prefix: process.env.RECADO_SESSION_PREFIX || 'whatsapp-sessions/',
            }),
            provider: 'gcs',
        }
    }

    return {
        store: createNoopStore(),
        provider: 'none',
    }
}

module.exports = {
    createRemoteStore,
}
