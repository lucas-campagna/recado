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
            text: 'hello',
            waitUntilMsgSent: true,
        },
    },
]
```

`findChatIds` scans a paginated slice of chats (`offset`/`limit`) and returns
exact-name matches.

`checkDestination` validates whether a destination exists and is writable.
