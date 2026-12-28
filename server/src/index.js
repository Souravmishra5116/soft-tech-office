import express from 'express';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import cors from 'cors';
import { getEnvConfig, getPublicSettings, updateEnvSettings, ensureWorkspaceDir, PROJECT_ROOT } from './config.js';
import { attachWebSocket, broadcast } from './wsHub.js';
import {
  getTeam,
  hireMember,
  removeMember,
  setMemberMode,
  setAllMembersMode,
  getChatThread,
  clearChatThread,
  getTokenUsageSummary,
  resetTokenUsage,
  getChangesLog,
  getAutomations,
} from './officeStore.js';
import {
  listProjects,
  getProjectById,
  buildFileTree,
  readProjectFile,
  writeProjectFile,
  createProject,
  deleteProject,
  openProjectFolder,
  getGitDiff,
  getGitOverview,
  getGitFileDiff,
  getGitCommitDetail,
  gitInit,
  gitFetch,
  gitStage,
  gitUnstage,
  gitDiscardFile,
  gitPull,
  gitCommit,
  gitPush,
  gitCheckout,
  gitCreateBranch,
  gitDeleteBranch,
  gitMergeBranch,
  gitStashSave,
  gitStashPop,
  gitStashDrop,
  gitCreateTag,
  gitClone,
  inspectPackages,
  installPackages,
  runProject,
  stopProject,
  getProjectLogs,
  clearProjectLogs,
  detectStartCommand,
} from './projectService.js';
import { executeChatPrompt } from './agentService.js';
import {
  parseNaturalLanguageAutomation,
  createAutomation,
  updateAutomation,
  deleteAutomation,
  runAutomationById,
  startAutomationScheduler,
} from './automationService.js';

const cfg = getEnvConfig();
ensureWorkspaceDir();

const app = express();
app.use(cors());
app.use(express.json({ limit: '5mb' }));

// Health
app.get('/api/health', (req, res) => {
  res.json({ ok: true, name: 'Soft-Tech Virtual 3D Office Server', time: Date.now() });
});

// ---------- Office / Bootstrap ----------
app.get('/api/office/state', async (req, res) => {
  try {
    const { workspaceDir, projects } = await listProjects();
    res.json({
      settings: getPublicSettings(),
      team: getTeam(),
      tokenUsage: getTokenUsageSummary(),
      projectsCount: projects.length,
      runningCount: projects.filter((p) => p.running).length,
      workspaceDir,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ---------- Team ----------
app.get('/api/team', (req, res) => {
  res.json({ team: getTeam() });
});

app.post('/api/team', (req, res) => {
  try {
    const { name, role, skill } = req.body || {};
    if (!name || !String(name).trim()) {
      return res.status(400).json({ error: 'Name is required' });
    }
    const member = hireMember({ name, role, skill });
    res.status(201).json({ member, team: getTeam() });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.patch('/api/team/:id/mode', (req, res) => {
  try {
    const { mode } = req.body || {};
    const member = setMemberMode(req.params.id, mode);
    res.json({ member, team: getTeam() });
  } catch (err) {
    res.status(404).json({ error: err.message });
  }
});

app.post('/api/team/mode-all', (req, res) => {
  try {
    const { mode } = req.body || {};
    const team = setAllMembersMode(mode);
    res.json({ team });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/team/:id', (req, res) => {
  try {
    const result = removeMember(req.params.id);
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// ---------- Chat & Autonomous Agent ----------
app.get('/api/chat/:employeeId', (req, res) => {
  res.json({ messages: getChatThread(req.params.employeeId) });
});

app.delete('/api/chat/:employeeId', (req, res) => {
  clearChatThread(req.params.employeeId);
  res.json({ cleared: true });
});

app.post('/api/chat/execute', async (req, res) => {
  try {
    const { employeeId, prompt, autoReply = true } = req.body || {};
    const result = await executeChatPrompt({ employeeId, prompt, autoReply });
    res.json({
      ...result,
      tokenUsage: getTokenUsageSummary(),
      team: getTeam(),
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// ---------- Projects Hub ----------
app.get('/api/projects', async (req, res) => {
  try {
    const data = await listProjects();
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/projects', async (req, res) => {
  try {
    const project = await createProject(req.body || {});
    res.status(201).json({ project });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/projects/clone', async (req, res) => {
  try {
    const { url, folderName } = req.body || {};
    const output = await gitClone(url, folderName);
    const data = await listProjects();
    res.json({ output, ...data });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get('/api/projects/:id', async (req, res) => {
  try {
    const project = await getProjectById(req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found' });
    const runtime = getProjectLogs(project.id);
    const startPlan = detectStartCommand(project.path);
    res.json({
      project,
      runtime,
      startCommand: startPlan?.label || null,
      changes: getChangesLog(project.id),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/projects/:id', async (req, res) => {
  try {
    const project = await getProjectById(req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found' });
    await stopProject(project.id);
    const result = deleteProject(project.path);
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/projects/:id/open-folder', async (req, res) => {
  try {
    const project = await getProjectById(req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found' });
    res.json(await openProjectFolder(project.path));
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get('/api/projects/:id/files', async (req, res) => {
  try {
    const project = await getProjectById(req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found' });
    res.json({ tree: buildFileTree(project.path) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/projects/:id/file', async (req, res) => {
  try {
    const project = await getProjectById(req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found' });
    const content = readProjectFile(project.path, String(req.query.path || ''));
    res.json({ path: req.query.path, content });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.put('/api/projects/:id/file', async (req, res) => {
  try {
    const project = await getProjectById(req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found' });
    const result = writeProjectFile(project.path, req.body?.path, req.body?.content);
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get('/api/projects/:id/diff', async (req, res) => {
  try {
    const project = await getProjectById(req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found' });
    const git = await getGitDiff(project.path);
    const changes = getChangesLog(project.id);
    res.json({ git, changes });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/projects/:id/git/pull', async (req, res) => {
  try {
    const project = await getProjectById(req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found' });
    res.json({ output: await gitPull(project.path) });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/projects/:id/git/commit', async (req, res) => {
  try {
    const project = await getProjectById(req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found' });
    res.json({ output: await gitCommit(project.path, req.body?.message, req.body || {}) });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/projects/:id/git/push', async (req, res) => {
  try {
    const project = await getProjectById(req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found' });
    res.json({ output: await gitPush(project.path, req.body || {}) });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get('/api/projects/:id/git/overview', async (req, res) => {
  try {
    const project = await getProjectById(req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found' });
    res.json(await getGitOverview(project.path));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/projects/:id/git/file-diff', async (req, res) => {
  try {
    const project = await getProjectById(req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found' });
    const staged = String(req.query.staged || '') === 'true';
    res.json(await getGitFileDiff(project.path, String(req.query.path || ''), staged));
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get('/api/projects/:id/git/commit/:hash', async (req, res) => {
  try {
    const project = await getProjectById(req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found' });
    res.json(await getGitCommitDetail(project.path, req.params.hash));
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/projects/:id/git/init', async (req, res) => {
  try {
    const project = await getProjectById(req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found' });
    res.json({ output: await gitInit(project.path) });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/projects/:id/git/fetch', async (req, res) => {
  try {
    const project = await getProjectById(req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found' });
    res.json({ output: await gitFetch(project.path) });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/projects/:id/git/stage', async (req, res) => {
  try {
    const project = await getProjectById(req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found' });
    res.json({ output: await gitStage(project.path, req.body?.files) });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/projects/:id/git/unstage', async (req, res) => {
  try {
    const project = await getProjectById(req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found' });
    res.json({ output: await gitUnstage(project.path, req.body?.files) });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/projects/:id/git/discard', async (req, res) => {
  try {
    const project = await getProjectById(req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found' });
    res.json({ output: await gitDiscardFile(project.path, req.body?.path, Boolean(req.body?.untracked)) });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/projects/:id/git/checkout', async (req, res) => {
  try {
    const project = await getProjectById(req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found' });
    res.json({ output: await gitCheckout(project.path, req.body?.branch) });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/projects/:id/git/branches', async (req, res) => {
  try {
    const project = await getProjectById(req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found' });
    res.json({ output: await gitCreateBranch(project.path, req.body?.name, req.body?.checkout !== false) });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/projects/:id/git/branches', async (req, res) => {
  try {
    const project = await getProjectById(req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found' });
    res.json({ output: await gitDeleteBranch(project.path, req.body?.name, Boolean(req.body?.force)) });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/projects/:id/git/merge', async (req, res) => {
  try {
    const project = await getProjectById(req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found' });
    res.json({ output: await gitMergeBranch(project.path, req.body?.branch) });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/projects/:id/git/stash', async (req, res) => {
  try {
    const project = await getProjectById(req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found' });
    res.json({ output: await gitStashSave(project.path, req.body?.message) });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/projects/:id/git/stash/pop', async (req, res) => {
  try {
    const project = await getProjectById(req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found' });
    res.json({ output: await gitStashPop(project.path, req.body?.ref) });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/projects/:id/git/stash/drop', async (req, res) => {
  try {
    const project = await getProjectById(req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found' });
    res.json({ output: await gitStashDrop(project.path, req.body?.ref) });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/projects/:id/git/tags', async (req, res) => {
  try {
    const project = await getProjectById(req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found' });
    res.json({ output: await gitCreateTag(project.path, req.body?.name, req.body?.message) });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get('/api/projects/:id/packages', async (req, res) => {
  try {
    const project = await getProjectById(req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found' });
    res.json(inspectPackages(project.path));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/projects/:id/packages/install', async (req, res) => {
  try {
    const project = await getProjectById(req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found' });
    const packages = Array.isArray(req.body?.packages) ? req.body.packages : [];
    const result = await installPackages(project.id, project.path, packages);
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/projects/:id/run', async (req, res) => {
  try {
    const project = await getProjectById(req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found' });
    const runtime = await runProject(project);
    res.json(runtime);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/projects/:id/stop', async (req, res) => {
  try {
    const project = await getProjectById(req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found' });
    res.json(await stopProject(project.id));
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get('/api/projects/:id/logs', async (req, res) => {
  const project = await getProjectById(req.params.id);
  if (!project) return res.status(404).json({ error: 'Project not found' });
  res.json(getProjectLogs(project.id));
});

app.delete('/api/projects/:id/logs', async (req, res) => {
  const project = await getProjectById(req.params.id);
  if (!project) return res.status(404).json({ error: 'Project not found' });
  res.json(clearProjectLogs(project.id));
});

// ---------- Automations ----------
app.get('/api/automations', (req, res) => {
  res.json({ automations: getAutomations() });
});

app.post('/api/automations/parse', (req, res) => {
  const parsed = parseNaturalLanguageAutomation(req.body?.prompt || '');
  res.json({ parsed });
});

app.post('/api/automations', (req, res) => {
  try {
    const item = createAutomation(req.body || {});
    res.status(201).json({ automation: item, automations: getAutomations() });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.patch('/api/automations/:id', (req, res) => {
  try {
    const item = updateAutomation(req.params.id, req.body || {});
    res.json({ automation: item, automations: getAutomations() });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/automations/:id', (req, res) => {
  deleteAutomation(req.params.id);
  res.json({ deleted: true, automations: getAutomations() });
});

app.post('/api/automations/:id/run', async (req, res) => {
  try {
    const item = await runAutomationById(req.params.id);
    res.json({ automation: item, automations: getAutomations() });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// ---------- Usage & Settings ----------
app.get('/api/usage', (req, res) => {
  res.json(getTokenUsageSummary());
});

app.post('/api/usage/reset', (req, res) => {
  res.json(resetTokenUsage());
});

app.get('/api/settings', (req, res) => {
  res.json({ settings: getPublicSettings() });
});

app.put('/api/settings', (req, res) => {
  try {
    const settings = updateEnvSettings(req.body || {});
    broadcast('settings_updated', settings);
    broadcast('token_usage', getTokenUsageSummary());
    res.json({ settings, tokenUsage: getTokenUsageSummary() });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// ---------- Live 3D Simulation Transition Log (for unattended verification) ----------
const simLogFile = path.join(PROJECT_ROOT, 'server', 'data', 'sim-log.json');
app.post('/api/sim/log', (req, res) => {
  try {
    let entries = [];
    if (fs.existsSync(simLogFile)) {
      entries = JSON.parse(fs.readFileSync(simLogFile, 'utf8'));
    }
    entries.push({ ...req.body, serverTs: Date.now() });
    if (entries.length > 400) entries = entries.slice(-400);
    fs.writeFileSync(simLogFile, JSON.stringify(entries, null, 2), 'utf8');
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
app.get('/api/sim/log', (req, res) => {
  try {
    const entries = fs.existsSync(simLogFile) ? JSON.parse(fs.readFileSync(simLogFile, 'utf8')) : [];
    res.json({ count: entries.length, entries });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
app.delete('/api/sim/log', (req, res) => {
  try {
    if (fs.existsSync(simLogFile)) fs.unlinkSync(simLogFile);
    res.json({ cleared: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Serve built React frontend in production mode (for standalone desktop app launcher)
const clientDist = path.join(PROJECT_ROOT, 'client', 'dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist, { index: false }));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/ws')) return next();
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

const server = http.createServer(app);
attachWebSocket(server);
startAutomationScheduler();

server.listen(cfg.port, () => {
  console.log(`Soft-Tech Office Server running on http://localhost:${cfg.port}`);
  console.log(`WebSocket ready at ws://localhost:${cfg.port}/ws`);
  console.log(`Workspace dir: ${cfg.workspaceDir}`);
});
