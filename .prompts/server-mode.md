# Recado Server Mode - Technical Specification

## Overview

Transform the Recado CLI from a one-shot command executor to a long-running server that accepts commands via REST API, STDIO, and WebSocket for real-time events.

## Architecture

```
┌─────────────────────────────────────────────────────┐
│                  Server (src/server.js)             │
├─────────────────────────────────────────────────────┤
│  Express + WebSocket Server                         │
│  - REST API: POST /api/execute                      │
│  - WS: /ws for events (QR, connection status)       │
│  - STDIO listener for JSON-RPC commands             │
├─────────────────────────────────────────────────────┤
│              Command Handler Layer                   │
│  - src/handlers/ (new directory)                    │
│  - Reusable by CLI, REST, STDIO                     │
├─────────────────────────────────────────────────────┤
│              Core Managers (existing)                │
│  - DeviceManager, TokenManager, Contracts           │
└─────────────────────────────────────────────────────┘
```

## New Files

| File | Purpose |
|------|---------|
| `src/server.js` | Main server entry point |
| `src/handlers/device-handlers.js` | pair, disconnect, status commands |
| `src/handlers/contract-handlers.js` | contract list, create, delete commands |
| `src/handlers/token-handlers.js` | token create, list, validate, revoke, delete commands |
| `src/handlers/send-handlers.js` | send message command |
| `src/stdio.js` | STDIO protocol handler |

## Modified Files

| File | Changes |
|------|---------|
| `src/cli.js` | Add --server, --port, --host, --stdio flags; delegate to handlers |
| `package.json` | Add express, ws dependencies |

## Dependencies

```json
{
  "express": "^4.x.x",
  "ws": "^8.x.x"
}
```

## CLI Options

```bash
recado --server              Start server mode (REST + WebSocket)
recado --server --stdio      Start server with STDIO input only
recado --port 3000           HTTP server port (default: 3000)
recado --host 0.0.0.0        Bind address (default: 0.0.0.0)
```

## REST API

### Execute Command

```http
POST /api/execute
Content-Type: application/json
```

**Request Body:**
```json
{
  "command": "send",
  "args": {
    "phone": "+1234567890",
    "message": "Hello!",
    "token": "rc_abc123..."
  }
}
```

**Success Response (200):**
```json
{
  "success": true,
  "result": {
    "message": "Message sent to +1234567890"
  }
}
```

**Error Response (400/500):**
```json
{
  "success": false,
  "error": "Token is invalid or revoked"
}
```

### Health Check

```http
GET /api/health
```

**Response:**
```json
{
  "status": "ok",
  "uptime": 3600,
  "version": "1.0.0"
}
```

## WebSocket API

### Connection

```javascript
const ws = new WebSocket('ws://localhost:3000/ws');
```

### Events

Server emits real-time WhatsApp device events:

```json
{
  "type": "event",
  "event": "qr",
  "data": {
    "clientId": "device-1",
    "qr": "..."
  }
}
```

```json
{
  "type": "event",
  "event": "deviceConnected",
  "data": {
    "clientId": "device-1"
  }
}
```

```json
{
  "type": "event",
  "event": "deviceDisconnected",
  "data": {
    "clientId": "device-1"
  }
}
```

```json
{
  "type": "event",
  "event": "authFailure",
  "data": {
    "clientId": "device-1",
    "error": "..."
  }
}
```

```json
{
  "type": "event",
  "event": "pairingCode",
  "data": {
    "clientId": "device-1",
    "pairingCode": "123456",
    "expiresAt": "2024-01-01T00:01:00Z"
  }
}
```

## STDIO Protocol

### Input (stdin)

JSON-RPC style commands, one per line:

```json
{
  "id": "req-1",
  "command": "send",
  "args": {
    "phone": "+1234567890",
    "message": "Hello!",
    "token": "rc_abc123..."
  }
}
```

### Output (stdout)

```json
{
  "id": "req-1",
  "success": true,
  "result": {
    "message": "Message sent to +1234567890"
  }
}
```

### Error Response

```json
{
  "id": "req-1",
  "success": false,
  "error": "Token is invalid or revoked"
}
```

## Available Commands

All CLI commands are available via REST and STDIO:

| Command | REST args | Description |
|---------|-----------|-------------|
| `pair` | `{ clientId }` | Connect a new WhatsApp device |
| `disconnect` | `{ clientId }` | Disconnect a device |
| `status` | `{ clientId? }` | Check connection status |
| `contract list` | `{}` | List available contract types |
| `contract create` | `{ type, ...options }` | Create a new contract |
| `contract delete` | `{ contractId }` | Delete a contract |
| `token create` | `{ clientId, contracts? }` | Create a new token |
| `token list` | `{ clientId }` | List tokens for a client |
| `token validate` | `{ secret }` | Validate a token |
| `token revoke` | `{ secret }` | Revoke a token |
| `token delete` | `{ secret }` | Delete a token |
| `send` | `{ phone, message, token }` | Send a WhatsApp message |

## Graceful Shutdown

On `SIGTERM` or `SIGINT`:

1. Stop accepting new HTTP/WebSocket/STDIO connections
2. Disconnect all WhatsApp device clients
3. Close HTTP server
4. Exit process

## Configuration

Environment variables:

| Variable | Description | Default |
|----------|-------------|---------|
| `PORT` | HTTP server port | `3000` |
| `HOST` | Bind address | `0.0.0.0` |
| `AWS_REGION` | AWS region | - |
| `AWS_ACCESS_KEY_ID` | AWS access key | - |
| `AWS_SECRET_ACCESS_KEY` | AWS secret key | - |
| `BUCKET_NAME` | S3 bucket name | - |
| `LOCAL_AUTH_PATH` | Local auth path | - |

## Example Usage

### Start Server

```bash
# Start REST + WebSocket server
recado --server

# Start with custom port
recado --server --port 8080

# Start with STDIO input only (for systemd)
recado --server --stdio
```

### REST API Example

```bash
# Send a message
curl -X POST http://localhost:3000/api/execute \
  -H "Content-Type: application/json" \
  -d '{
    "command": "send",
    "args": {
      "phone": "+1234567890",
      "message": "Hello!",
      "token": "rc_abc123def456"
    }
  }'

# Check health
curl http://localhost:3000/api/health
```

### STDIO Example

```bash
# Pipe commands to STDIO
echo '{"id": "1", "command": "status", "args": {}}' | recado --server --stdio
```

### WebSocket Example

```javascript
const ws = new WebSocket('ws://localhost:3000/ws');

ws.on('open', () => {
  console.log('Connected to Recado server');
});

ws.on('message', (data) => {
  const event = JSON.parse(data);
  console.log('Event:', event);
  
  if (event.event === 'qr') {
    console.log('Scan QR:', event.data.qr);
  }
});
```

## Error Codes

| Code | Description |
|------|-------------|
| `COMMAND_NOT_FOUND` | Unknown command |
| `INVALID_ARGS` | Missing or invalid arguments |
| `TOKEN_INVALID` | Token is invalid or revoked |
| `PERMISSION_DENIED` | Token contracts don't allow action |
| `DEVICE_NOT_FOUND` | Device not connected |
| `DEVICE_ERROR` | WhatsApp device error |
| `INTERNAL_ERROR` | Server internal error |
