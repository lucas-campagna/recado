# @recado/recado-core

Queue-based API for WhatsApp command execution.

## Public API

```js
const { runCommands } = require('@recado/recado-core')

const response = await runCommands({
    clientId: 'uuid',
    commands: [
        { type: 'sendText', args: { chatId: '5511999999999@c.us', text: 'hello' } },
    ],
})
```

## Environment Variables

- `CLIENT_IDLE_TIMEOUT_MS` (optional, default: `120000`)
- `MAX_CLIENTS` (optional, default: `2`)
- `CHROME_EXECUTABLE_PATH` (optional)
- `RECADO_RUNTIME_PATH` (optional, default: `/tmp/recado`)
- `RECADO_SESSION_PREFIX` (optional, default: `whatsapp-sessions/`)

Storage auto-detection:

- AWS S3 when `AWS_REGION` and `BUCKET_NAME` are set
- GCS when `GCS_BUCKET_NAME` is set
- local/noop otherwise
