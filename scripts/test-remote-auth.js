const fs = require('fs');
const path = require('path');
const archiver = require('archiver');

async function makeZipWithDefault(outPath) {
    await fs.promises.mkdir(path.dirname(outPath), { recursive: true });
    return new Promise((resolve, reject) => {
        const output = fs.createWriteStream(outPath);
        const archive = archiver('zip');

        output.on('close', resolve);
        archive.on('error', reject);

        archive.pipe(output);
        archive.append('ok', { name: 'Default/test.txt' });
        archive.finalize();
    });
}

async function run() {
    const RemoteAuth = require('../node_modules/whatsapp-web.js/src/authStrategies/RemoteAuth');
    const clientId = 'test-client-123';
    const basePath = path.join(__dirname, 'data_test');
    const dataPath = path.join(basePath, `sessions`, clientId);

    // Scenario 1: local session exists
    const localUserDataDir = path.join(dataPath, `RemoteAuth-${clientId}`);
    await fs.promises.rm(basePath, { recursive: true, force: true }).catch(() => {});
    await fs.promises.mkdir(path.join(localUserDataDir, 'Default'), { recursive: true });
    await fs.promises.writeFile(path.join(localUserDataDir, 'Default', 'hello.txt'), 'hello');

    const fakeStore1 = {
        sessionExists: async ({ session }) => {
            console.log('fakeStore1.sessionExists called with', session);
            return false; // irrelevant because local exists
        },
        extract: async (opts) => {
            console.log('fakeStore1.extract called', opts);
        },
        save: async (opts) => {
            console.log('fakeStore1.save called', opts);
        },
        delete: async (opts) => {
            console.log('fakeStore1.delete called', opts);
        },
    };

    const ra1 = new RemoteAuth({ clientId, dataPath, store: fakeStore1, backupSyncIntervalMs: 60000 });
    ra1.setup({ options: { puppeteer: {} } });
    console.log('\n--- Running beforeBrowserInitialized with local session present ---');
    await ra1.beforeBrowserInitialized();

    // Scenario 2: no local, but remote exists
    await fs.promises.rm(basePath, { recursive: true, force: true }).catch(() => {});
    const fakeStore2 = {
        sessionExists: async ({ session }) => {
            console.log('fakeStore2.sessionExists called with', session);
            return true;
        },
        extract: async ({ session, path: outPath }) => {
            console.log('fakeStore2.extract called, creating zip at', outPath);
            await makeZipWithDefault(outPath);
        },
        save: async (opts) => {
            console.log('fakeStore2.save called', opts);
        },
        delete: async (opts) => {
            console.log('fakeStore2.delete called', opts);
        },
    };

    const ra2 = new RemoteAuth({ clientId, dataPath, store: fakeStore2, backupSyncIntervalMs: 60000 });
    ra2.setup({ options: { puppeteer: {} } });
    console.log('\n--- Running beforeBrowserInitialized with remote session present ---');
    await ra2.beforeBrowserInitialized();

    // Check that files were extracted
    const exists = await fs.promises.access(path.join(dataPath, `RemoteAuth-${clientId}`, 'Default', 'test.txt')).then(() => true).catch(() => false);
    console.log('Extraction created Default/test.txt ?', exists);
}

run().catch((err) => {
    console.error('Test failed', err);
    process.exit(1);
});
