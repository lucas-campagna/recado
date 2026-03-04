# AGENTS.md - Development Guidelines for Recado

## Project Overview

Recado is a Node.js project that provides WhatsApp messaging automation using whatsapp-web.js. It supports sending messages, media, and handling incoming messages.

## Commands

### Running the Project

```bash
npm start          # Run the main entry point (node src)
npm run dev        # Run in development mode (node src/cli.js)
```

### Testing

```bash
npm test           # Run all tests with Jest
npx jest                        # Run all tests
npx jest path/to/test.js       # Run a single test file
npx jest --testNamePattern=foo # Run tests matching "foo"
npx jest --watch                # Watch mode
```

### Linting/Type Checking

No ESLint or TypeScript is currently configured. If added:
- Run ESLint: `npx eslint src/`
- Check TypeScript: `npx tsc --noEmit`

## Code Style Guidelines

### Language

- Use **CommonJS** modules (`require` / `module.exports`)
- Target Node.js v18+

### Formatting

- Use **4 spaces** for indentation (not tabs)
- **No semicolons** at end of statements
- Use **single quotes** for strings
- Use trailing commas in multi-line objects/arrays
- Maximum line length: 100 characters (soft limit)

### Naming Conventions

- **Files**: kebab-case (e.g., `whatsapp-helper.js`)
- **Functions**: camelCase (e.g., `sendMessage`)
- **Classes**: PascalCase (e.g., `WhatsAppClient`)
- **Constants**: UPPER_SNAKE_CASE (e.g., `DEFAULT_TIMEOUT`)
- **Booleans**: Prefix with `is`, `has`, `should` (e.g., `isReady`)

### Imports

```javascript
// Group imports by type (empty line between groups):
// 1. Node built-ins
const path = require('path');
const fs = require('fs');

// 2. External packages
const express = require('express');
const { Client } = require('whatsapp-web.js');

// 3. Local modules
const whatsapp = require('./whatsapp');
const utils = require('./utils');
```

### Async/Await

- Always use `async`/`await` for asynchronous operations
- Never use bare `.then()` chains
- Always handle errors with `try`/`catch`

```javascript
// Good
async function send(msg) {
    try {
        return await client.sendMessage(msg);
    } catch (err) {
        console.error('Failed to send:', err);
        throw err;
    }
}

// Bad
function send(msg) {
    return client.sendMessage(msg).then(...)
}
```

### Error Handling

- Throw `Error` objects with descriptive messages
- Include context in error messages
- Log errors before re-throwing in async functions

```javascript
// Good
if (!client) {
    throw new Error('WhatsApp client not initialized. Call createClient() first.');
}

// Bad
if (!client) throw 'Client not initialized';
```

### Functions

- Keep functions small and focused (max ~50 lines)
- Use early returns to avoid nested conditionals
- Document exported functions with JSDoc for IDE support

```javascript
/**
 * Send a text message to a WhatsApp chat.
 * @param {string} chatId - The WhatsApp chat ID
 * @param {string} text - The message text
 * @returns {Promise<Message>} The sent message
 */
async function sendMessage(chatId, text) { ... }
```

### Configuration

- Use `dotenv` for environment variables
- Document all env vars in `.env.example`
- Use meaningful names: `WA_SESSION_PATH`, `AWS_REGION`

### Testing

- Test files: `*.test.js` or `*.spec.js` in `__tests__/` directories
- Use Jest (already configured)
- Mock external dependencies (Puppeteer, AWS SDK)
- Follow AAA pattern: Arrange, Act, Assert

```javascript
describe('sendMessage', () => {
    it('should throw if client not initialized', async () => {
        // Arrange
        whatsapp.destroy();

        // Act & Assert
        await expect(whatsapp.sendMessage('id', 'text'))
            .rejects.toThrow('not initialized');
    });
});
```

### Logging

- Use `console.log`, `console.error` for now
- Use emoji prefixes for visual distinction: `📱`, `✅`, `❌`, `⚠️`
- Keep logs concise and informative

### WhatsApp-Specific Guidelines

- Always check `client.info` exists before sending (client ready)
- Use proper chat IDs (format: `phone@c.us` for individuals, `groupid@g.us` for groups)
- Handle QR code scanning for authentication
- Store sessions persistently with `LocalAuth` for development

## Project Structure

```
src/
├── index.js      # Main entry, exports public API
├── whatsapp.js   # WhatsApp client implementation
├── cli.js        # CLI entry point (if applicable)
└── ...

.env              # Environment variables (not committed)
.env.example      # Template for env vars
WHATSAPP_WEB_JS.md  # WhatsApp library documentation
```

## Security

- Never commit secrets (API keys, tokens) to git
- Add sensitive files to `.gitignore`
- Use environment variables for credentials
- Validate all user inputs

## Dependencies

- Minimize external dependencies
- Prefer well-maintained packages
- Pin versions in `package.json` for critical dependencies
