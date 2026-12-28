async function request(url, options = {}) {
  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  getState: () => request('/api/office/state'),

  // Team
  getTeam: () => request('/api/team'),
  hireMember: (payload) => request('/api/team', { method: 'POST', body: payload }),
  removeMember: (id) => request(`/api/team/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  setMemberMode: (id, mode) => request(`/api/team/${encodeURIComponent(id)}/mode`, { method: 'PATCH', body: { mode } }),
  setAllMode: (mode) => request('/api/team/mode-all', { method: 'POST', body: { mode } }),

  // Chat
  getChat: (employeeId) => request(`/api/chat/${encodeURIComponent(employeeId)}`),
  clearChat: (employeeId) => request(`/api/chat/${encodeURIComponent(employeeId)}`, { method: 'DELETE' }),
  executeChat: (employeeId, prompt) =>
    request('/api/chat/execute', {
      method: 'POST',
      body: { employeeId, prompt, autoReply: true },
    }),

  // Projects
  getProjects: () => request('/api/projects'),
  createProject: (payload) => request('/api/projects', { method: 'POST', body: payload }),
  cloneProject: (payload) => request('/api/projects/clone', { method: 'POST', body: payload }),
  getProject: (id) => request(`/api/projects/${encodeURIComponent(id)}`),
  deleteProject: (id) => request(`/api/projects/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  openFolder: (id) => request(`/api/projects/${encodeURIComponent(id)}/open-folder`, { method: 'POST' }),
  getFiles: (id) => request(`/api/projects/${encodeURIComponent(id)}/files`),
  readFile: (id, filePath) => request(`/api/projects/${encodeURIComponent(id)}/file?path=${encodeURIComponent(filePath)}`),
  writeFile: (id, filePath, content) =>
    request(`/api/projects/${encodeURIComponent(id)}/file`, { method: 'PUT', body: { path: filePath, content } }),
  getDiff: (id) => request(`/api/projects/${encodeURIComponent(id)}/diff`),
  getGitOverview: (id) => request(`/api/projects/${encodeURIComponent(id)}/git/overview`),
  getGitFileDiff: (id, filePath, staged = false) =>
    request(`/api/projects/${encodeURIComponent(id)}/git/file-diff?path=${encodeURIComponent(filePath)}&staged=${staged}`),
  getGitCommit: (id, hash) => request(`/api/projects/${encodeURIComponent(id)}/git/commit/${encodeURIComponent(hash)}`),
  gitInit: (id) => request(`/api/projects/${encodeURIComponent(id)}/git/init`, { method: 'POST' }),
  gitFetch: (id) => request(`/api/projects/${encodeURIComponent(id)}/git/fetch`, { method: 'POST' }),
  gitStage: (id, files = []) => request(`/api/projects/${encodeURIComponent(id)}/git/stage`, { method: 'POST', body: { files } }),
  gitUnstage: (id, files = []) => request(`/api/projects/${encodeURIComponent(id)}/git/unstage`, { method: 'POST', body: { files } }),
  gitDiscard: (id, filePath, untracked = false) =>
    request(`/api/projects/${encodeURIComponent(id)}/git/discard`, { method: 'POST', body: { path: filePath, untracked } }),
  gitPull: (id) => request(`/api/projects/${encodeURIComponent(id)}/git/pull`, { method: 'POST' }),
  gitCommit: (id, message, options = {}) =>
    request(`/api/projects/${encodeURIComponent(id)}/git/commit`, { method: 'POST', body: { message, ...options } }),
  gitPush: (id, options = {}) =>
    request(`/api/projects/${encodeURIComponent(id)}/git/push`, { method: 'POST', body: options }),
  gitCheckout: (id, branch) => request(`/api/projects/${encodeURIComponent(id)}/git/checkout`, { method: 'POST', body: { branch } }),
  gitCreateBranch: (id, name, checkout = true) =>
    request(`/api/projects/${encodeURIComponent(id)}/git/branches`, { method: 'POST', body: { name, checkout } }),
  gitDeleteBranch: (id, name, force = false) =>
    request(`/api/projects/${encodeURIComponent(id)}/git/branches`, { method: 'DELETE', body: { name, force } }),
  gitMerge: (id, branch) => request(`/api/projects/${encodeURIComponent(id)}/git/merge`, { method: 'POST', body: { branch } }),
  gitStashSave: (id, message = '') => request(`/api/projects/${encodeURIComponent(id)}/git/stash`, { method: 'POST', body: { message } }),
  gitStashPop: (id, ref = 'stash@{0}') => request(`/api/projects/${encodeURIComponent(id)}/git/stash/pop`, { method: 'POST', body: { ref } }),
  gitStashDrop: (id, ref = 'stash@{0}') => request(`/api/projects/${encodeURIComponent(id)}/git/stash/drop`, { method: 'POST', body: { ref } }),
  gitCreateTag: (id, name, message = '') =>
    request(`/api/projects/${encodeURIComponent(id)}/git/tags`, { method: 'POST', body: { name, message } }),
  getPackages: (id) => request(`/api/projects/${encodeURIComponent(id)}/packages`),
  installPackages: (id, packages = []) =>
    request(`/api/projects/${encodeURIComponent(id)}/packages/install`, { method: 'POST', body: { packages } }),
  runProject: (id) => request(`/api/projects/${encodeURIComponent(id)}/run`, { method: 'POST' }),
  stopProject: (id) => request(`/api/projects/${encodeURIComponent(id)}/stop`, { method: 'POST' }),
  getLogs: (id) => request(`/api/projects/${encodeURIComponent(id)}/logs`),
  clearLogs: (id) => request(`/api/projects/${encodeURIComponent(id)}/logs`, { method: 'DELETE' }),

  // Automations
  getAutomations: () => request('/api/automations'),
  parseAutomation: (prompt) => request('/api/automations/parse', { method: 'POST', body: { prompt } }),
  createAutomation: (payload) => request('/api/automations', { method: 'POST', body: payload }),
  updateAutomation: (id, patch) => request(`/api/automations/${encodeURIComponent(id)}`, { method: 'PATCH', body: patch }),
  deleteAutomation: (id) => request(`/api/automations/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  runAutomation: (id) => request(`/api/automations/${encodeURIComponent(id)}/run`, { method: 'POST' }),

  // Usage & Settings
  getUsage: () => request('/api/usage'),
  resetUsage: () => request('/api/usage/reset', { method: 'POST' }),
  getSettings: () => request('/api/settings'),
  saveSettings: (patch) => request('/api/settings', { method: 'PUT', body: patch }),
};
