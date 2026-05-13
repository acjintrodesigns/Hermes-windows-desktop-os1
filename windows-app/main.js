const { app, BrowserWindow, ipcMain } = require('electron');
const fs = require('fs').promises;
const path = require('path');
const { spawn } = require('child_process');

const connectionsFileName = 'connections.json';
const configFileName = 'app-config.json';

function getStoragePath() {
  return app.getPath('userData');
}

function getConnectionsFilePath() {
  return path.join(getStoragePath(), connectionsFileName);
}

function getConfigFilePath() {
  return path.join(getStoragePath(), configFileName);
}

async function ensureStorage() {
  const storagePath = getStoragePath();
  await fs.mkdir(storagePath, { recursive: true });
}

async function readConnections() {
  await ensureStorage();
  const filePath = getConnectionsFilePath();

  try {
    const contents = await fs.readFile(filePath, 'utf8');
    return JSON.parse(contents);
  } catch (error) {
    if (error.code === 'ENOENT') {
      return [];
    }
    console.error('Failed to read connections:', error);
    return [];
  }
}

async function readConfig() {
  await ensureStorage();
  const filePath = getConfigFilePath();

  try {
    const contents = await fs.readFile(filePath, 'utf8');
    return JSON.parse(contents);
  } catch (error) {
    if (error.code === 'ENOENT') {
      return {};
    }
    console.error('Failed to read config:', error);
    return {};
  }
}

async function writeConfig(config) {
  await ensureStorage();
  const filePath = getConfigFilePath();
  const contents = JSON.stringify(config, null, 2);
  await fs.writeFile(filePath, contents, 'utf8');
}

async function writeConnections(connections) {
  await ensureStorage();
  const filePath = getConnectionsFilePath();
  const contents = JSON.stringify(connections, null, 2);
  await fs.writeFile(filePath, contents, 'utf8');
}

async function testSSHConnection(connection) {
  return new Promise((resolve, reject) => {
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

    args.push(connection.sshHost, 'echo "SSH connection test successful"');

    const ssh = spawn('ssh.exe', args, { stdio: 'pipe' });

    let stdout = '';
    let stderr = '';

    ssh.stdout.on('data', (data) => {
      stdout += data.toString();
    });

    ssh.stderr.on('data', (data) => {
      stderr += data.toString();
    });

    ssh.on('close', (code) => {
      if (code === 0 && stdout.trim().includes('SSH connection test successful')) {
        resolve({ success: true, output: stdout.trim() });
      } else {
        reject(new Error(`SSH connection failed (exit code ${code}): ${stderr.trim()}`));
      }
    });

    ssh.on('error', (error) => {
      reject(new Error(`SSH process error: ${error.message}`));
    });
  });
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
  const mainWindow = new BrowserWindow({
    width: 1200,
    height: 820,
    minWidth: 1000,
    minHeight: 660,
    title: 'OS1 for Windows',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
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

ipcMain.handle('ping', async () => {
  return 'pong';
});

ipcMain.handle('get-connections', async () => {
  return await readConnections();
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

ipcMain.handle('get-config', async () => {
  return await readConfig();
});

ipcMain.handle('save-config', async (_, config) => {
  await writeConfig(config);
  return config;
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

    try {
      const result = await testSSHConnection(connection);
      return {
        success: true,
        message: `SSH connection to ${connection.sshHost} verified successfully.`,
        connection,
        sshTest: result,
      };
    } catch (error) {
      throw new Error(`SSH connection failed: ${error.message}`);
    }
  }

  return {
    success: true,
    message: `Connected to ${connection.label}`,
    connection,
  };
});
