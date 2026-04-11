# Recado Monorepo

Monorepo layout:

- `lib/recado-core`: queue-based API and WhatsApp execution engine
- `apps/cli`: local CLI runner for command files
- `apps/lambda-aws`: AWS Lambda entrypoint
- `apps/lambda-gcp`: GCP Function entrypoint
- `infra/aws`: Terraform for AWS deployment
- `infra/gcp`: Terraform for GCP deployment

## Local CLI

Create a command file, for example `commands.js`:

```js
module.exports = [
    {
        type: 'findChatIds',
        args: {
            chatName: 'Test',
            offset: 0,
            limit: 100,
        },
    },
    {
        type: 'checkDestination',
        args: {
            chatName: 'Test',
        },
    },
    {
        type: 'sendText',
        args: {
            chatName: 'Test',
            text: 'hello from recado',
            waitUntilMsgSent: true,
        },
    },
]
```

Run:

```bash
CHROME_EXECUTABLE_PATH="/usr/bin/google-chrome" \
npm run cli -- ./commands.js
```

If `CLIENT_ID` is missing, the CLI automatically starts QR auth flow and prints a
generated client id.

## Core API

```js
const { runCommands } = require('@recado/recado-core')

await runCommands({
    clientId: 'uuid',
    commands: [
        { type: 'sendText', args: { chatId: '5511999999999@c.us', text: 'hi' } },
    ],
})
```
