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

const sessionsList = document.getElementById('sessions-list');
const sessionForm = document.getElementById('session-form');
const sessionTitleField = document.getElementById('session-title');
const sessionNotesField = document.getElementById('session-notes');
const sessionFormMessage = document.getElementById('session-form-message');

const kanbanForm = document.getElementById('kanban-form');
const kanbanTitleField = document.getElementById('kanban-title');
const kanbanColumnField = document.getElementById('kanban-column');
const kanbanTodoList = document.getElementById('kanban-todo');
const kanbanDoingList = document.getElementById('kanban-doing');
const kanbanDoneList = document.getElementById('kanban-done');
const kanbanFormMessage = document.getElementById('kanban-form-message');

const filesList = document.getElementById('files-list');
const fileForm = document.getElementById('file-form');
const filePathField = document.getElementById('file-path');
const fileDescriptionField = document.getElementById('file-description');
const fileFormMessage = document.getElementById('file-form-message');

const terminalForm = document.getElementById('terminal-form');
const terminalCommandField = document.getElementById('terminal-command');
const terminalOutput = document.getElementById('terminal-output');
const terminalMessage = document.getElementById('terminal-message');

const appState = {
  connections: [],
  workspace: {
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
  },
};

function showMessage(target, message, type = 'info') {
  if (!target) {
    return;
  }
  target.textContent = message;
  target.className = `card-result ${type}`;
}

function formatTransportSummary(connection) {
  if (connection.transportKind === 'orgo') {
    return `Orgo · workspace ${connection.orgoWorkspaceId || '(unset)'}`;
  }
  return `SSH · ${connection.sshHost || '(unset)'}${connection.sshUser ? ` @ ${connection.sshUser}` : ''}`;
}

function updateStatusForSelection() {
  const selected = appState.connections.find((item) => item.id === appState.workspace.selectedConnectionId);
  if (!selected) {
    statusPill.textContent = 'Ready';
    statusPill.classList.remove('good');
    statusPill.classList.remove('bad');
    ipcStatus.textContent = 'No connection selected';
    return;
  }

  statusPill.textContent = `Using ${selected.transportKind.toUpperCase()}`;
  statusPill.classList.add('good');
  statusPill.classList.remove('bad');
  ipcStatus.textContent = `${selected.label} (${formatTransportSummary(selected)})`;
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
      const isSelected = appState.workspace.selectedConnectionId === connection.id;

      return `
        <div class="connection-card${isSelected ? ' selected-card' : ''}">
          <div>
            <strong>${label}</strong>
            <div class="connection-meta">${summary}</div>
          </div>
          <div class="connection-actions">
            <button class="small primary select-button" data-id="${connection.id}">Select</button>
            <button class="small primary connect-button" data-id="${connection.id}">Connect</button>
            <button class="small secondary edit-button" data-id="${connection.id}">Edit</button>
            <button class="small danger delete-button" data-id="${connection.id}">Delete</button>
          </div>
        </div>
      `;
    })
    .join('');

  document.querySelectorAll('.select-button').forEach((button) => {
    button.addEventListener('click', async () => {
      const id = button.dataset.id;
      appState.workspace.selectedConnectionId = id;
      await saveWorkspaceState();
      renderConnections(appState.connections);
      updateStatusForSelection();
      showMessage(connectionFormMessage, 'Active connection selected.', 'success');
    });
  });

  document.querySelectorAll('.connect-button').forEach((button) => {
    button.addEventListener('click', async () => {
      const id = button.dataset.id;
      try {
        const result = await window.electronAPI.connectToConnection(id);
        appState.workspace.selectedConnectionId = id;
        await saveWorkspaceState();
        renderConnections(appState.connections);
        updateStatusForSelection();
        showMessage(connectionFormMessage, result.message, 'success');
      } catch (error) {
        showMessage(connectionFormMessage, `Unable to connect: ${error.message}`, 'error');
      }
    });
  });

  document.querySelectorAll('.edit-button').forEach((button) => {
    button.addEventListener('click', async () => {
      const id = button.dataset.id;
      const connection = appState.connections.find((item) => item.id === id);
      if (connection) {
        loadConnectionIntoForm(connection);
      }
    });
  });

  document.querySelectorAll('.delete-button').forEach((button) => {
    button.addEventListener('click', async () => {
      const id = button.dataset.id;
      await window.electronAPI.deleteConnection(id);
      appState.connections = await window.electronAPI.getConnections();
      if (appState.workspace.selectedConnectionId === id) {
        appState.workspace.selectedConnectionId = '';
      }
      await saveWorkspaceState();
      renderConnections(appState.connections);
      updateStatusForSelection();
      showMessage(connectionFormMessage, 'Connection deleted.', 'success');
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
  showMessage(connectionFormMessage, 'Loaded connection into editor.', 'success');
}

function resetConnectionForm() {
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

function renderSessions() {
  const sessions = appState.workspace.sessions;
  if (!sessions.length) {
    sessionsList.innerHTML = '<div class="empty-state">No sessions yet.</div>';
    return;
  }

  sessionsList.innerHTML = sessions
    .map((session) => `
      <div class="connection-card">
        <div>
          <strong>${session.title}</strong>
          <div class="connection-meta">${session.notes || 'No notes'}</div>
        </div>
        <div class="connection-actions">
          <button class="small danger delete-session" data-id="${session.id}">Delete</button>
        </div>
      </div>
    `)
    .join('');

  document.querySelectorAll('.delete-session').forEach((button) => {
    button.addEventListener('click', async () => {
      const id = button.dataset.id;
      appState.workspace.sessions = appState.workspace.sessions.filter((item) => item.id !== id);
      await saveWorkspaceState();
      renderSessions();
      showMessage(sessionFormMessage, 'Session removed.', 'success');
    });
  });
}

function renderKanban() {
  const { todo, doing, done } = appState.workspace.kanban;

  const renderColumn = (target, items, columnName) => {
    if (!items.length) {
      target.innerHTML = '<div class="empty-state">No cards.</div>';
      return;
    }

    target.innerHTML = items
      .map((item) => `
        <div class="connection-card">
          <div>
            <strong>${item.title}</strong>
          </div>
          <div class="connection-actions">
            ${columnName !== 'todo' ? `<button class="small secondary move-card" data-id="${item.id}" data-target="todo">Todo</button>` : ''}
            ${columnName !== 'doing' ? `<button class="small secondary move-card" data-id="${item.id}" data-target="doing">Doing</button>` : ''}
            ${columnName !== 'done' ? `<button class="small secondary move-card" data-id="${item.id}" data-target="done">Done</button>` : ''}
            <button class="small danger delete-card" data-id="${item.id}">Delete</button>
          </div>
        </div>
      `)
      .join('');
  };

  renderColumn(kanbanTodoList, todo, 'todo');
  renderColumn(kanbanDoingList, doing, 'doing');
  renderColumn(kanbanDoneList, done, 'done');

  document.querySelectorAll('.move-card').forEach((button) => {
    button.addEventListener('click', async () => {
      const id = button.dataset.id;
      const target = button.dataset.target;
      const card = [...todo, ...doing, ...done].find((item) => item.id === id);
      if (!card) {
        return;
      }

      appState.workspace.kanban.todo = todo.filter((item) => item.id !== id);
      appState.workspace.kanban.doing = doing.filter((item) => item.id !== id);
      appState.workspace.kanban.done = done.filter((item) => item.id !== id);
      appState.workspace.kanban[target].push(card);

      await saveWorkspaceState();
      renderKanban();
      showMessage(kanbanFormMessage, `Moved card to ${target}.`, 'success');
    });
  });

  document.querySelectorAll('.delete-card').forEach((button) => {
    button.addEventListener('click', async () => {
      const id = button.dataset.id;
      appState.workspace.kanban.todo = todo.filter((item) => item.id !== id);
      appState.workspace.kanban.doing = doing.filter((item) => item.id !== id);
      appState.workspace.kanban.done = done.filter((item) => item.id !== id);
      await saveWorkspaceState();
      renderKanban();
      showMessage(kanbanFormMessage, 'Card removed.', 'success');
    });
  });
}

function renderFiles() {
  const files = appState.workspace.files;
  if (!files.length) {
    filesList.innerHTML = '<div class="empty-state">No tracked files yet.</div>';
    return;
  }

  filesList.innerHTML = files
    .map((item) => `
      <div class="connection-card">
        <div>
          <strong>${item.path}</strong>
          <div class="connection-meta">${item.description || 'No description'}</div>
        </div>
        <div class="connection-actions">
          <button class="small danger delete-file" data-id="${item.id}">Delete</button>
        </div>
      </div>
    `)
    .join('');

  document.querySelectorAll('.delete-file').forEach((button) => {
    button.addEventListener('click', async () => {
      const id = button.dataset.id;
      appState.workspace.files = appState.workspace.files.filter((item) => item.id !== id);
      await saveWorkspaceState();
      renderFiles();
      showMessage(fileFormMessage, 'File entry removed.', 'success');
    });
  });
}

function renderTerminalHistory() {
  const history = appState.workspace.terminalHistory;
  if (!history.length) {
    terminalOutput.textContent = 'Terminal output will appear here.';
    return;
  }

  terminalOutput.textContent = history
    .slice(-20)
    .map((entry) => `[${entry.ranAt}] $ ${entry.command}\n${entry.stdout || ''}${entry.stderr ? `\n${entry.stderr}` : ''}`)
    .join('\n\n');
}

async function loadConfig() {
  try {
    const config = await window.electronAPI.getConfig();
    orogoApiKeyField.value = config.orogoApiKey || '';
  } catch (error) {
    showMessage(orogoKeyMessage, `Unable to load Orgo key: ${error.message}`, 'error');
  }
}

async function saveConfig() {
  try {
    const config = {
      orogoApiKey: orogoApiKeyField.value.trim(),
    };
    await window.electronAPI.saveConfig(config);
    showMessage(orogoKeyMessage, 'Orgo API key saved locally.', 'success');
  } catch (error) {
    showMessage(orogoKeyMessage, `Unable to save Orgo key: ${error.message}`, 'error');
  }
}

async function saveWorkspaceState() {
  await window.electronAPI.saveWorkspaceState(appState.workspace);
}

function applySection(section) {
  navButtons.forEach((item) => item.classList.toggle('active', item.getAttribute('data-section') === section));
  panels.forEach((panel) => panel.classList.toggle('active', panel.id === section));
}

async function initialize() {
  appState.connections = await window.electronAPI.getConnections();
  appState.workspace = {
    ...appState.workspace,
    ...(await window.electronAPI.getWorkspaceState()),
  };
  await loadConfig();

  applySection(appState.workspace.activeSection || 'overview');
  renderConnections(appState.connections);
  renderSessions();
  renderKanban();
  renderFiles();
  renderTerminalHistory();
  updateStatusForSelection();
}

navButtons.forEach((button) => {
  button.addEventListener('click', async () => {
    const section = button.getAttribute('data-section');
    appState.workspace.activeSection = section;
    applySection(section);
    await saveWorkspaceState();
  });
});

transportField.addEventListener('change', () => {
  const transport = transportField.value;
  sshFields.classList.toggle('hidden', transport !== 'ssh');
  orgoFields.classList.toggle('hidden', transport !== 'orgo');
});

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
    showMessage(connectionFormMessage, 'Label is required.', 'error');
    return;
  }
  if (connection.transportKind === 'ssh' && !connection.sshHost) {
    showMessage(connectionFormMessage, 'SSH host is required.', 'error');
    return;
  }
  if (connection.transportKind === 'orgo' && !connection.orgoWorkspaceId) {
    showMessage(connectionFormMessage, 'Orgo workspace ID is required.', 'error');
    return;
  }

  try {
    const saved = await window.electronAPI.saveConnection(connection);
    appState.connections = await window.electronAPI.getConnections();
    if (!appState.workspace.selectedConnectionId) {
      appState.workspace.selectedConnectionId = saved.id;
    }
    await saveWorkspaceState();
    resetConnectionForm();
    renderConnections(appState.connections);
    updateStatusForSelection();
    showMessage(connectionFormMessage, 'Connection saved successfully.', 'success');
  } catch (error) {
    showMessage(connectionFormMessage, `Unable to save connection: ${error.message}`, 'error');
  }
});

resetButton.addEventListener('click', (event) => {
  event.preventDefault();
  resetConnectionForm();
});

saveOrgoKeyButton.addEventListener('click', async () => {
  await saveConfig();
});

sessionForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const title = sessionTitleField.value.trim();
  if (!title) {
    showMessage(sessionFormMessage, 'Session title is required.', 'error');
    return;
  }

  appState.workspace.sessions.push({
    id: crypto.randomUUID(),
    title,
    notes: sessionNotesField.value.trim(),
    createdAt: new Date().toISOString(),
  });

  sessionTitleField.value = '';
  sessionNotesField.value = '';
  await saveWorkspaceState();
  renderSessions();
  showMessage(sessionFormMessage, 'Session added.', 'success');
});

kanbanForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const title = kanbanTitleField.value.trim();
  if (!title) {
    showMessage(kanbanFormMessage, 'Card title is required.', 'error');
    return;
  }

  appState.workspace.kanban[kanbanColumnField.value].push({
    id: crypto.randomUUID(),
    title,
    createdAt: new Date().toISOString(),
  });

  kanbanTitleField.value = '';
  await saveWorkspaceState();
  renderKanban();
  showMessage(kanbanFormMessage, 'Card created.', 'success');
});

fileForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const filePath = filePathField.value.trim();
  if (!filePath) {
    showMessage(fileFormMessage, 'File path is required.', 'error');
    return;
  }

  appState.workspace.files.push({
    id: crypto.randomUUID(),
    path: filePath,
    description: fileDescriptionField.value.trim(),
    createdAt: new Date().toISOString(),
  });

  filePathField.value = '';
  fileDescriptionField.value = '';
  await saveWorkspaceState();
  renderFiles();
  showMessage(fileFormMessage, 'File entry saved.', 'success');
});

terminalForm.addEventListener('submit', async (event) => {
  event.preventDefault();

  const selectedConnectionId = appState.workspace.selectedConnectionId;
  if (!selectedConnectionId) {
    showMessage(terminalMessage, 'Select a connection first.', 'error');
    return;
  }

  const command = terminalCommandField.value.trim();
  if (!command) {
    showMessage(terminalMessage, 'Enter a command to run.', 'error');
    return;
  }

  showMessage(terminalMessage, 'Running command...', 'info');

  try {
    const result = await window.electronAPI.runRemoteCommand({
      connectionId: selectedConnectionId,
      command,
    });

    appState.workspace.terminalHistory.push(result);
    await saveWorkspaceState();
    renderTerminalHistory();

    if (result.exitCode === 0) {
      showMessage(terminalMessage, 'Command completed successfully.', 'success');
    } else {
      showMessage(terminalMessage, `Command exited with code ${result.exitCode}.`, 'error');
    }
  } catch (error) {
    showMessage(terminalMessage, `Command failed: ${error.message}`, 'error');
  }
});

initialize().catch((error) => {
  console.error('Initialization failed:', error);
  statusPill.textContent = 'Error';
  statusPill.classList.add('bad');
  ipcStatus.textContent = `Failed to initialize app: ${error.message}`;
});
