const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  ping: () => ipcRenderer.invoke('ping'),
  getConnections: () => ipcRenderer.invoke('get-connections'),
  saveConnection: (connection) => ipcRenderer.invoke('save-connection', connection),
  deleteConnection: (id) => ipcRenderer.invoke('delete-connection', id),
  connectToConnection: (id) => ipcRenderer.invoke('connect-to-connection', id),
  getConfig: () => ipcRenderer.invoke('get-config'),
  saveConfig: (config) => ipcRenderer.invoke('save-config', config),
  getWorkspaceState: () => ipcRenderer.invoke('get-workspace-state'),
  saveWorkspaceState: (state) => ipcRenderer.invoke('save-workspace-state', state),
  runRemoteCommand: (payload) => ipcRenderer.invoke('run-remote-command', payload),
});
