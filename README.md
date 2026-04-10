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
        type: 'sendText',
        args: {
            chatId: '5511999999999@c.us',
            text: 'hello from recado',
        },
    },
]
```

Run:

```bash
CLIENT_ID="your-client-id" npm run cli -- ./commands.js
```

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
