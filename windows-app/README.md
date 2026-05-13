# OS1 Windows Port Scaffold

This folder contains a minimal Windows desktop shell for the OS1 / Hermes Desktop port.

## Run locally

1. Open a terminal in `windows-app`
2. Run `npm install`
3. Run `npm start`

The app launches an Electron window with connection management and Orgo API key configuration.

## What this scaffold includes

- `main.js` — Electron main process, IPC handlers, and connection storage
- `preload.js` — secure IPC bridge for renderer communication
- `index.html` — UI shell with navigation, connection forms, and Orgo key input
- `renderer.js` — UI interaction logic for CRUD operations and config
- `styles.css` — basic OS1-inspired styling (coral on cream)

## Current features

- ✅ Connection CRUD (Create, Read, Update, Delete) with JSON storage
- ✅ SSH and Orgo transport types with form validation
- ✅ Orgo API key configuration and local persistence
- ✅ Connection verification (Orgo HTTP API calls, SSH connectivity tests)
- ✅ Basic IPC communication and error handling

## Next steps

- Implement actual terminal sessions using WebSockets (Orgo) and child processes (SSH)
- Add session/workspace management UI
- Port file browser, kanban board, and provider views
- Add Windows-specific features (native notifications, system integration)
- Package as standalone Windows executable
