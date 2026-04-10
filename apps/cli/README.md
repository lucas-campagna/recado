# @recado/cli

CLI wrapper around `@recado/recado-core`.

## Usage

```bash
CLIENT_ID="your-client-id" npm run cli -- ./commands.js
```

`commands.js` must export an array at root:

```js
module.exports = [
    {
        type: 'init',
    },
    {
        type: 'status',
    },
    {
        type: 'sendText',
        args: {
            chatId: '5511999999999@c.us',
            text: 'hello',
        },
    },
]
```

`init` will display QR code in terminal and block until ready/failure.
