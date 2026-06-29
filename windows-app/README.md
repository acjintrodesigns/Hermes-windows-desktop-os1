# OS1 Windows Port Scaffold

This folder contains a minimal Windows desktop shell for the OS1 / Hermes Desktop port.

## Complete setup (Windows)

1. Install Node.js 18+ (includes npm).
2. From repo root run:

```powershell
cd windows-app
npm install
npm start
```

Alternative one-command launcher from repo root:

```powershell
./scripts/run-windows-app.ps1
```

The app launches an Electron window with connection management, workspace state, sessions, kanban, file entries, and remote command execution.

## First-time app setup

1. Open **Connections**.
2. Add a connection:
	- SSH: label + host (user/port optional)
	- Orgo: label + workspace ID + computer ID
3. For Orgo, save your API key in the **Orgo API key** card.
4. Click **Connect** on a saved connection.
5. Click **Select** to mark active connection for terminal commands.
6. Open **Terminal** and run a test command (for example `uname -a` on Linux hosts).

## Troubleshooting

- If `npm start` says `ENOENT ... package.json`, you are in the repo root. Run from `windows-app`.
- If PowerShell blocks script execution for `run-windows-app.ps1`, run:

```powershell
Set-ExecutionPolicy -Scope Process Bypass
./scripts/run-windows-app.ps1
```

- `npm audit` may report vulnerabilities from transitive dependencies. You can inspect with `npm audit` before deciding whether to run a forced fix.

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
- ✅ Workspace state persistence (active connection, sessions, kanban, files, terminal history)
- ✅ Remote command execution in Terminal for selected SSH or Orgo connections
- ✅ Basic IPC communication and error handling

## Next steps

- Implement actual terminal sessions using WebSockets (Orgo) and child processes (SSH)
- Add session/workspace management UI
- Port file browser, kanban board, and provider views
- Add Windows-specific features (native notifications, system integration)
- Package as standalone Windows executable
