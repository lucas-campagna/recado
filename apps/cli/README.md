# @recado/cli

CLI wrapper around `@recado/recado-core`.

## Usage

```bash
CHROME_EXECUTABLE_PATH="/usr/bin/google-chrome" \
npm run cli -- ./commands.js
```

If `CLIENT_ID` is missing, Recado starts the QR auth flow automatically and prints
the assigned id.

`commands.js` must export an array at root:

```js
module.exports = [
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
