const navButtons = document.querySelectorAll('.nav-button');
const panels = document.querySelectorAll('.panel');
const statusPill = document.getElementById('status-pill');
const ipcStatus = document.getElementById('ipc-status');
const connectionsList = document.getElementById('connections-list');
const connectionForm = document.getElementById('connection-form');
const connectionIdField = document.getElementById('connection-id');
const connectionLabelField = document.getElementById('connection-label');
const transportField = document.getElementById('connection-transport');
const sshFields = document.getElementById('ssh-fields');
const orgoFields = document.getElementById('orgo-fields');
const sshAliasField = document.getElementById('ssh-alias');
const sshHostField = document.getElementById('ssh-host');
const sshUserField = document.getElementById('ssh-user');
const sshPortField = document.getElementById('ssh-port');
const orgoWorkspaceField = document.getElementById('orgo-workspace');
const orgoComputerField = document.getElementById('orgo-computer');
const hermesProfileField = document.getElementById('connection-profile');
const resetButton = document.getElementById('reset-form');
const connectionFormMessage = document.getElementById('connection-form-message');
const orogoApiKeyField = document.getElementById('orgo-api-key');
const saveOrgoKeyButton = document.getElementById('save-orogo-key');
const orogoKeyMessage = document.getElementById('orogo-key-message');

navButtons.forEach((button) => {
  button.addEventListener('click', () => {
    navButtons.forEach((item) => item.classList.remove('active'));
    panels.forEach((panel) => panel.classList.remove('active'));

    button.classList.add('active');
    const section = button.getAttribute('data-section');
    document.getElementById(section).classList.add('active');
  });
});

transportField.addEventListener('change', () => {
  const transport = transportField.value;
  sshFields.classList.toggle('hidden', transport !== 'ssh');
  orgoFields.classList.toggle('hidden', transport !== 'orgo');
});

function formatTransportSummary(connection) {
  if (connection.transportKind === 'orgo') {
    return `Orgo · workspace ${connection.orgoWorkspaceId || '(unset)'}`;
  }

  return `SSH · ${connection.sshHost || '(unset)'}${connection.sshUser ? ` @ ${connection.sshUser}` : ''}`;
}

function renderConnections(connections) {
  if (!connections.length) {
    connectionsList.innerHTML = '<div class="empty-state">No saved connections yet.</div>';
    return;
  }

  connectionsList.innerHTML = connections
    .map((connection) => {
      const label = connection.label || 'Untitled host';
      const summary = formatTransportSummary(connection);
      return `
        <div class="connection-card">
          <div>
            <strong>${label}</strong>
            <div class="connection-meta">${summary}</div>
          </div>
          <div class="connection-actions">
            <button class="small primary connect-button" data-id="${connection.id}">Connect</button>
            <button class="small secondary edit-button" data-id="${connection.id}">Edit</button>
            <button class="small danger delete-button" data-id="${connection.id}">Delete</button>
          </div>
        </div>
      `;
    })
    .join('');

  document.querySelectorAll('.connect-button').forEach((button) => {
    button.addEventListener('click', async () => {
      const id = button.dataset.id;
      try {
        const result = await window.electronAPI.connectToConnection(id);
        showMessage(result.message, 'success');
      } catch (error) {
        showMessage(`Unable to connect: ${error.message}`, 'error');
      }
    });
  });

  document.querySelectorAll('.edit-button').forEach((button) => {
    button.addEventListener('click', async () => {
      const id = button.dataset.id;
      const connections = await window.electronAPI.getConnections();
      const connection = connections.find((item) => item.id === id);
      if (connection) {
        loadConnectionIntoForm(connection);
      }
    });
  });

  document.querySelectorAll('.delete-button').forEach((button) => {
    button.addEventListener('click', async () => {
      const id = button.dataset.id;
      await window.electronAPI.deleteConnection(id);
      await loadConnections();
      showMessage('Connection deleted.', 'success');
    });
  });
}

function loadConnectionIntoForm(connection) {
  connectionIdField.value = connection.id || '';
  connectionLabelField.value = connection.label || '';
  transportField.value = connection.transportKind || 'ssh';
  sshAliasField.value = connection.sshAlias || '';
  sshHostField.value = connection.sshHost || '';
  sshUserField.value = connection.sshUser || '';
  sshPortField.value = connection.sshPort || '';
  orgoWorkspaceField.value = connection.orgoWorkspaceId || '';
  orgoComputerField.value = connection.orgoComputerId || '';
  hermesProfileField.value = connection.hermesProfile || '';
  transportField.dispatchEvent(new Event('change'));
  showMessage('Loaded connection into editor.', 'success');
}

function resetForm() {
  connectionIdField.value = '';
  connectionLabelField.value = '';
  transportField.value = 'ssh';
  sshAliasField.value = '';
  sshHostField.value = '';
  sshUserField.value = '';
  sshPortField.value = '';
  orgoWorkspaceField.value = '';
  orgoComputerField.value = '';
  hermesProfileField.value = '';
  transportField.dispatchEvent(new Event('change'));
  connectionFormMessage.textContent = '';
}

function showMessage(message, type = 'info') {
  connectionFormMessage.textContent = message;
  connectionFormMessage.className = `card-result ${type}`;
}

function showOrgoMessage(message, type = 'info') {
  orogoKeyMessage.textContent = message;
  orogoKeyMessage.className = `card-result ${type}`;
}

async function loadConfig() {
  try {
    const config = await window.electronAPI.getConfig();
    orogoApiKeyField.value = config.orogoApiKey || '';
  } catch (error) {
    showOrgoMessage(`Unable to load Orgo key: ${error.message}`, 'error');
  }
}

async function saveConfig() {
  try {
    const config = {
      orogoApiKey: orogoApiKeyField.value.trim(),
    };
    await window.electronAPI.saveConfig(config);
    showOrgoMessage('Orgo API key saved locally.', 'success');
  } catch (error) {
    showOrgoMessage(`Unable to save Orgo key: ${error.message}`, 'error');
  }
}

async function loadConnections() {
  try {
    const connections = await window.electronAPI.getConnections();
    renderConnections(connections);
  } catch (error) {
    connectionsList.innerHTML = `<div class="error-state">Unable to load saved connections: ${error.message}</div>`;
  }
}

connectionForm.addEventListener('submit', async (event) => {
  event.preventDefault();

  const connection = {
    id: connectionIdField.value || undefined,
    label: connectionLabelField.value.trim(),
    transportKind: transportField.value,
    sshAlias: sshAliasField.value.trim(),
    sshHost: sshHostField.value.trim(),
    sshUser: sshUserField.value.trim(),
    sshPort: sshPortField.value ? parseInt(sshPortField.value, 10) : null,
    orgoWorkspaceId: orgoWorkspaceField.value.trim(),
    orgoComputerId: orgoComputerField.value.trim(),
    hermesProfile: hermesProfileField.value.trim(),
  };

  if (!connection.label) {
    showMessage('Label is required.', 'error');
    return;
  }

  if (connection.transportKind === 'ssh' && !connection.sshHost) {
    showMessage('SSH host is required.', 'error');
    return;
  }

  if (connection.transportKind === 'orgo' && !connection.orgoWorkspaceId) {
    showMessage('Orgo workspace ID is required.', 'error');
    return;
  }

  try {
    await window.electronAPI.saveConnection(connection);
    await loadConnections();
    resetForm();
    showMessage('Connection saved successfully.', 'success');
  } catch (error) {
    showMessage(`Unable to save connection: ${error.message}`, 'error');
  }
});

resetButton.addEventListener('click', (event) => {
  event.preventDefault();
  resetForm();
});

saveOrgoKeyButton.addEventListener('click', async () => {
  await saveConfig();
});

verifyButton.addEventListener('click', async () => {
  verifyResult.textContent = 'Checking...';
  try {
    const response = await window.electronAPI.ping();
    verifyResult.textContent = `Electron IPC response: ${response}`;
    statusPill.textContent = 'Connected';
    statusPill.classList.add('good');
    ipcStatus.textContent = response;
  } catch (error) {
    verifyResult.textContent = `Error: ${error.message}`;
    statusPill.textContent = 'Error';
    statusPill.classList.add('bad');
    ipcStatus.textContent = 'failed';
  }
});

loadConfig().then(loadConnections).catch((error) => {
  console.error('Failed to initialize renderer:', error);
});
