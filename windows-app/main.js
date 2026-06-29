const { app, BrowserWindow, ipcMain } = require('electron');
const fsSync = require('fs');
const fs = require('fs').promises;
const path = require('path');
const { spawn } = require('child_process');

const connectionsFileName = 'connections.json';
const configFileName = 'app-config.json';
const workspaceStateFileName = 'workspace-state.json';
let mainWindow = null;

function configureRuntimePaths() {
  // Keep Electron profile and cache in a writable location under AppData.
  const runtimeRoot = path.join(app.getPath('appData'), 'OS1-windows');
  const userDataPath = path.join(runtimeRoot, 'UserData');
  const sessionDataPath = path.join(runtimeRoot, 'SessionData');

  fsSync.mkdirSync(userDataPath, { recursive: true });
  fsSync.mkdirSync(sessionDataPath, { recursive: true });

  app.setPath('userData', userDataPath);
  app.setPath('sessionData', sessionDataPath);
}

configureRuntimePaths();
app.disableHardwareAcceleration();
app.commandLine.appendSwitch('disable-gpu-shader-disk-cache');

function getStoragePath() {
  return app.getPath('userData');
}

function getConnectionsFilePath() {
  return path.join(getStoragePath(), connectionsFileName);
}

function getConfigFilePath() {
  return path.join(getStoragePath(), configFileName);
}

function getWorkspaceStateFilePath() {
  return path.join(getStoragePath(), workspaceStateFileName);
}

async function ensureStorage() {
  const storagePath = getStoragePath();
  await fs.mkdir(storagePath, { recursive: true });
}

async function readJSON(filePath, fallback) {
  await ensureStorage();
  try {
    const contents = await fs.readFile(filePath, 'utf8');
    return JSON.parse(contents);
  } catch (error) {
    if (error.code !== 'ENOENT') {
      console.error(`Failed to read ${path.basename(filePath)}:`, error);
    }
    return fallback;
  }
}

async function writeJSON(filePath, data) {
  await ensureStorage();
  await fs.writeFile(filePath, JSON.stringify(data, null, 2), 'utf8');
}

async function readConnections() {
  return readJSON(getConnectionsFilePath(), []);
}

async function readConfig() {
  return readJSON(getConfigFilePath(), {});
}

async function readWorkspaceState() {
  return readJSON(getWorkspaceStateFilePath(), {
    activeSection: 'overview',
    selectedConnectionId: '',
    sessions: [],
    kanban: {
      todo: [],
      doing: [],
      done: [],
    },
    files: [],
    terminalHistory: [],
  });
}

async function writeConnections(connections) {
  await writeJSON(getConnectionsFilePath(), connections);
}

async function writeConfig(config) {
  await writeJSON(getConfigFilePath(), config);
}

async function writeWorkspaceState(state) {
  await writeJSON(getWorkspaceStateFilePath(), state);
}

function buildSSHArgs(connection, remoteCommand) {
  const args = [
    '-o', 'BatchMode=yes',
    '-o', 'ConnectTimeout=10',
    '-o', 'StrictHostKeyChecking=no',
    '-o', 'UserKnownHostsFile=/dev/null',
  ];

  if (connection.sshUser) {
    args.push('-l', connection.sshUser);
  }

  if (connection.sshPort) {
    args.push('-p', connection.sshPort.toString());
  }

  args.push(connection.sshHost, remoteCommand);
  return args;
}

async function runSSHCommand(connection, remoteCommand) {
  return new Promise((resolve, reject) => {
    const ssh = spawn('ssh.exe', buildSSHArgs(connection, remoteCommand), { stdio: 'pipe' });
    let stdout = '';
    let stderr = '';

    ssh.stdout.on('data', (data) => {
      stdout += data.toString();
    });

    ssh.stderr.on('data', (data) => {
      stderr += data.toString();
    });

    ssh.on('close', (code) => {
      resolve({
        stdout: stdout.trimEnd(),
        stderr: stderr.trimEnd(),
        exitCode: typeof code === 'number' ? code : 1,
      });
    });

    ssh.on('error', (error) => {
      reject(new Error(`SSH process error: ${error.message}`));
    });
  });
}

async function testSSHConnection(connection) {
  const result = await runSSHCommand(connection, 'echo "SSH connection test successful"');
  if (result.exitCode !== 0 || !result.stdout.includes('SSH connection test successful')) {
    throw new Error(`SSH connection failed (exit code ${result.exitCode}): ${result.stderr || result.stdout}`);
  }
  return { success: true, output: result.stdout };
}

async function runOrgoCommand(connection, command) {
  const config = await readConfig();
  const apiKey = config.orogoApiKey?.trim();
  if (!apiKey) {
    throw new Error('OS1 Orgo API key is not configured. Enter it in the Connections panel.');
  }
  if (!connection.orgoComputerId) {
    throw new Error('Orgo computer ID is missing for this connection.');
  }

  const url = `https://www.orgo.ai/api/computers/${encodeURIComponent(connection.orgoComputerId)}/bash`;
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({ command }),
  });

  const payloadText = await response.text();
  if (!response.ok) {
    throw new Error(`Orgo command failed: ${response.status} ${response.statusText} ${payloadText}`);
  }

  let payload;
  try {
    payload = JSON.parse(payloadText);
  } catch {
    payload = { success: true, output: payloadText };
  }

  return {
    stdout: payload.output || '',
    stderr: '',
    exitCode: payload.success === false ? 1 : 0,
  };
}

function normalizeConnection(connection) {
  return {
    id: connection.id || crypto.randomUUID(),
    label: connection.label || 'Untitled Host',
    hermesProfile: connection.hermesProfile || '',
    transportKind: connection.transportKind || 'ssh',
    sshAlias: connection.sshAlias || '',
    sshHost: connection.sshHost || '',
    sshPort: connection.sshPort || null,
    sshUser: connection.sshUser || '',
    orgoWorkspaceId: connection.orgoWorkspaceId || '',
    orgoComputerId: connection.orgoComputerId || '',
    createdAt: connection.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    lastConnectedAt: connection.lastConnectedAt || null,
  };
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1300,
    height: 860,
    minWidth: 1050,
    minHeight: 700,
    title: 'OS1 for Windows',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  mainWindow.loadFile(path.join(__dirname, 'index.html'));
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

ipcMain.handle('ping', async () => 'pong');
ipcMain.handle('get-connections', async () => readConnections());
ipcMain.handle('get-config', async () => readConfig());
ipcMain.handle('get-workspace-state', async () => readWorkspaceState());

ipcMain.handle('save-config', async (_, config) => {
  await writeConfig(config);
  return config;
});

ipcMain.handle('save-workspace-state', async (_, state) => {
  await writeWorkspaceState(state);
  return state;
});

ipcMain.handle('save-connection', async (_, connection) => {
  const connections = await readConnections();
  const normalized = normalizeConnection(connection);
  const existingIndex = connections.findIndex((item) => item.id === normalized.id);

  if (existingIndex >= 0) {
    connections[existingIndex] = normalized;
  } else {
    connections.push(normalized);
  }

  await writeConnections(connections);
  return normalized;
});

ipcMain.handle('delete-connection', async (_, id) => {
  const connections = await readConnections();
  const filtered = connections.filter((item) => item.id !== id);
  await writeConnections(filtered);
  return filtered;
});

ipcMain.handle('connect-to-connection', async (_, id) => {
  const connections = await readConnections();
  const connection = connections.find((item) => item.id === id);
  if (!connection) {
    throw new Error('Connection not found');
  }

  if (connection.transportKind === 'orgo') {
    const config = await readConfig();
    const apiKey = config.orogoApiKey?.trim();
    if (!apiKey) {
      throw new Error('OS1 Orgo API key is not configured. Enter it in the Connections panel.');
    }
    if (!connection.orgoComputerId) {
      throw new Error('Orgo computer ID is missing for this connection.');
    }

    const url = `https://www.orgo.ai/api/computers/${encodeURIComponent(connection.orgoComputerId)}`;
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        Accept: 'application/json',
      },
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`Orgo connection failed: ${response.status} ${response.statusText} ${text}`);
    }

    const data = await response.json();
    return {
      success: true,
      message: `Verified Orgo computer ${connection.orgoComputerId} successfully.`,
      connection,
      data,
    };
  }

  if (connection.transportKind === 'ssh') {
    if (!connection.sshHost) {
      throw new Error('SSH host is required.');
    }

    const result = await testSSHConnection(connection);
    return {
      success: true,
      message: `SSH connection to ${connection.sshHost} verified successfully.`,
      connection,
      sshTest: result,
    };
  }

  return {
    success: true,
    message: `Connected to ${connection.label}`,
    connection,
  };
});

ipcMain.handle('run-remote-command', async (_, payload) => {
  const { connectionId, command } = payload || {};
  if (!connectionId) {
    throw new Error('A connection ID is required.');
  }
  if (!command || !command.trim()) {
    throw new Error('A command is required.');
  }

  const connections = await readConnections();
  const connection = connections.find((item) => item.id === connectionId);
  if (!connection) {
    throw new Error('Connection not found.');
  }

  let result;
  if (connection.transportKind === 'ssh') {
    if (!connection.sshHost) {
      throw new Error('SSH host is required.');
    }
    result = await runSSHCommand(connection, command.trim());
  } else if (connection.transportKind === 'orgo') {
    result = await runOrgoCommand(connection, command.trim());
  } else {
    throw new Error(`Unsupported transport: ${connection.transportKind}`);
  }

  return {
    ...result,
    connectionId,
    transportKind: connection.transportKind,
    ranAt: new Date().toISOString(),
    command: command.trim(),
  };
});
