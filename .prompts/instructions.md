# Recado - WhatsApp Messaging CLI

Recado is a WhatsApp messaging CLI tool with token-based authentication and contract-based access control.

## Core Functionality

### Device Management
- Connect/disconnect WhatsApp devices via QR code or pairing code
- Stores session data in AWS S3 (or locally)
- Uses `whatsapp-web.js` library

### Token-based Authentication
- Creates API tokens with format `rc_<randomhex>`
- Tokens are tied to specific WhatsApp devices (`clientId`)
- Supports revoking and listing tokens

### Access Control via Contracts
- **Permission Contract**: Controls what actions are allowed (send messages, read messages/contacts/groups/status, manage device)
- **Time-bound Contract**: Restricts access to a specific time window (valid-from/valid-until)

## CLI Commands

```
recado pair <clientId>              Connect a new WhatsApp device
recado disconnect <clientId>         Disconnect a device
recado status [clientId]            Check connection status
recado contract list                List available contract types
recado contract create              Create permission or time-bound contracts
recado token create <clientId>      Create API tokens with attached contracts
recado token list <clientId>         List tokens for a client
recado token validate <secret>      Validate a token
recado token revoke <secret>        Revoke a token
recado send <phone> <message>       Send WhatsApp messages using token auth
```

## Key Files

- `src/cli.js` - CLI entry point with all commands
- `src/device-manager.js` - WhatsApp device connection management
- `src/token-manager.js` - Token creation, validation, and contract evaluation
- `src/contracts/` - Contract system (permission, time-bound)
- `src/storage/s3-storage.js` - AWS S3 storage abstraction

## Environment Variables

See `.env.example` for required configuration:
- `AWS_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`
- `BUCKET_NAME` - S3 bucket for session/token storage
