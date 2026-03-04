# WhatsApp Web.js Usage Guide

## Installation

```bash
npm install whatsapp-web.js
```

Requires Node.js v18+.

## Basic Usage

```javascript
const { Client } = require('whatsapp-web.js');

const client = new Client();

client.on('qr', (qr) => {
    console.log('Scan this QR code:', qr);
});

client.on('ready', () => {
    console.log('Client is ready!');
});

client.on('message', msg => {
    if (msg.body === '!ping') {
        msg.reply('pong');
    }
});

client.initialize();
```

## Authentication

Use `LocalAuth` to save sessions:

```javascript
const { Client, LocalAuth } = require('whatsapp-web.js');

const client = new Client({
    authStrategy: new LocalAuth()
});
```

## Sending Messages

```javascript
// Send to chat ID
client.sendMessage('chatId', 'Hello!');

// Reply to message
msg.reply('Pong');
```

## Sending Media

```javascript
const { MessageMedia } = require('whatsapp-web.js');

// From file
const media = MessageMedia.fromFilePath('./image.png');
client.sendMessage('chatId', media);

// From URL
const media = await MessageMedia.fromUrl('https://example.com/image.jpg');
client.sendMessage('chatId', media);
```

## Key Events

| Event | Description |
|-------|-------------|
| `qr` | QR code received |
| `ready` | Client ready |
| `authenticated` | Authentication successful |
| `auth_failure` | Authentication failed |
| `message` | Message received |
| `message_create` | Message sent |
| `message_ack` | Message acknowledgement changed |
| `disconnected` | Client disconnected |

## Common Methods

```javascript
// Get chat
const chat = await client.getChatById('chatId');

// Get contact
const contact = await msg.getContact();

// Send presence
client.sendPresenceAvailable();
client.sendPresenceUnavailable();

// Send typing indicator
chat.sendStateTyping();

// Mark as seen
client.sendSeen('chatId');
```

## Groups

```javascript
// Create group
const group = await client.createGroup('Group Name', ['userId1', 'userId2']);

// Add participants
group.addParticipants(['userId']);

// Remove participants
group.removeParticipants(['userId']);

// Get invite code
const inviteCode = await group.getInviteCode();
```

## Notes

- WhatsApp may block unofficial clients - use cautiously in production
- Buttons and lists are deprecated by WhatsApp
- Requires Google Chrome for sending videos
