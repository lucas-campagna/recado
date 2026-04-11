# @recado/recado-core

Queue-based API for WhatsApp command execution.

## Public API

```js
const { runCommands } = require('@recado/recado-core')

const response = await runCommands({
    // optional: if omitted, recado will run QR init flow and assign one
    clientId: 'uuid',
    commands: [
        { type: 'findChatIds', args: { chatName: 'Test', offset: 0, limit: 100 } },
        { type: 'checkDestination', args: { chatName: 'Test' } },
        {
            type: 'sendText',
            args: { chatName: 'Test', text: 'hello', waitUntilMsgSent: true },
        },
    ],
})
```

## Environment Variables

- `MAX_CLIENTS` (optional, default: `2`)
- `CHROME_EXECUTABLE_PATH` (optional)
- `BROWSER_PATH` (optional fallback for Chrome path)
- `PUPPETEER_EXECUTABLE_PATH` (optional fallback for Chrome path)
- `RECADO_RUNTIME_PATH` (optional, default: `/tmp/recado`)
- `RECADO_SESSION_PREFIX` (optional, default: `whatsapp-sessions/`)

Storage auto-detection:

- AWS S3 when `AWS_REGION` and `BUCKET_NAME` are set
- GCS when `GCS_BUCKET_NAME` is set
- local/noop otherwise
