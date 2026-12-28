import crypto from 'node:crypto';
import { getAutomations, saveAutomations, getTeam } from './officeStore.js';
import { listProjects, inspectPackages, gitPull, getGitDiff } from './projectService.js';
import { executeChatPrompt } from './agentService.js';

let schedulerTimer = null;

export function parseNaturalLanguageAutomation(input) {
  const text = String(input || '').trim();
  const lower = text.toLowerCase();

  let type = 'custom_prompt';
  if (/standup|daily report|team summary|aaj ka report/.test(lower)) type = 'daily_standup';
  else if (/package|npm|pip|dependency|audit|deps/.test(lower)) type = 'package_audit';
  else if (/git pull|pull.*summary|sync git|fetch/.test(lower)) type = 'git_pull_summary';
  else if (/code review|review code|bug check|lint/.test(lower)) type = 'ai_code_review';
  else if (/scan|health|workspace/.test(lower)) type = 'workspace_scan';

  let mode = 'manual';
  let intervalMinutes = 60;
  const minMatch = lower.match(/(?:every|har)\s+(\d+)\s*(?:min|minute|minutes|m)\b/);
  const hrMatch = lower.match(/(?:every|har)\s+(\d+)\s*(?:hr|hour|hours|ghante|ghanta|h)\b/);
  const dailyMatch = /\b(daily|roz|every day|har din)\b/.test(lower);
  const hourlyMatch = /\b(hourly|har ghante|every hour)\b/.test(lower);

  if (minMatch) {
    mode = 'interval';
    intervalMinutes = Math.max(5, Number(minMatch[1]));
  } else if (hrMatch) {
    mode = 'interval';
    intervalMinutes = Math.max(5, Number(hrMatch[1]) * 60);
  } else if (dailyMatch) {
    mode = 'interval';
    intervalMinutes = 1440;
  } else if (hourlyMatch) {
    mode = 'interval';
    intervalMinutes = 60;
  }

  const labelMap = {
    ai_code_review: 'AI Code Review',
    package_audit: 'Package Audit',
    daily_standup: 'Daily Standup Report',
    workspace_scan: 'Workspace Health Scan',
    git_pull_summary: 'Git Pull & Summary',
    custom_prompt: 'AI Custom Automation',
  };

  const team = getTeam();
  const assignee = team.find((m) => lower.includes(m.name.split(' ')[0].toLowerCase())) || team.find((m) => !m.isManager) || team[0];

  return {
    name: `${labelMap[type]}${mode === 'interval' ? ` (${intervalMinutes >= 60 ? `${intervalMinutes / 60}h` : `${intervalMinutes}m`})` : ''}`,
    type,
    prompt: text,
    targetProject: '',
    assigneeId: assignee?.id || 'dev-ananya',
    mode,
    intervalMinutes,
    enabled: mode === 'interval',
  };
}

export function createAutomation(payload) {
  const list = getAutomations();
  const item = {
    id: `auto-${crypto.randomUUID().slice(0, 8)}`,
    name: String(payload.name || 'Untitled Automation').trim(),
    type: payload.type || 'custom_prompt',
    prompt: String(payload.prompt || '').trim(),
    targetProject: payload.targetProject || '',
    assigneeId: payload.assigneeId || 'dev-ananya',
    mode: payload.mode === 'interval' ? 'interval' : 'manual',
    intervalMinutes: Math.max(1, Number(payload.intervalMinutes || 60)),
    enabled: Boolean(payload.enabled ?? (payload.mode === 'interval')),
    lastRunAt: null,
    lastStatus: 'idle',
    lastSummary: '',
    runs: [],
  };
  list.unshift(item);
  saveAutomations(list);
  return item;
}

export function updateAutomation(id, patch) {
  const list = getAutomations();
  const idx = list.findIndex((a) => a.id === id);
  if (idx === -1) throw new Error('Automation not found');
  list[idx] = { ...list[idx], ...patch, id };
  saveAutomations(list);
  return list[idx];
}

export function deleteAutomation(id) {
  const list = getAutomations();
  const next = list.filter((a) => a.id !== id);
  saveAutomations(next);
  return { deleted: true, id };
}

export async function runAutomationById(id) {
  const list = getAutomations();
  const item = list.find((a) => a.id === id);
  if (!item) throw new Error('Automation not found');

  item.lastStatus = 'running';
  saveAutomations(list);

  const startedAt = Date.now();
  let summary = '';
  let status = 'success';

  try {
    const { workspaceDir, projects } = await listProjects();
    const filtered = item.targetProject
      ? projects.filter((p) => p.id === item.targetProject || p.name === item.targetProject)
      : projects;

    if (item.type === 'workspace_scan') {
      const running = projects.filter((p) => p.running).length;
      const gitCount = projects.filter((p) => p.vcs === 'git').length;
      summary = `Scanned ${projects.length} project(s) in ${workspaceDir}: ${gitCount} Git, ${running} running.`;
    } else if (item.type === 'package_audit') {
      const lines = [];
      for (const p of filtered) {
        const pkg = inspectPackages(p.path);
        if (pkg.ecosystem !== 'none') {
          lines.push(`${p.name} (${pkg.ecosystem}): ${pkg.summary.installed} installed, ${pkg.summary.missing} missing, ${pkg.summary.outdated} outdated`);
        }
      }
      summary = lines.length ? lines.join(' | ') : 'No supported package manifests found to audit.';
    } else if (item.type === 'git_pull_summary') {
      const results = [];
      for (const p of filtered.filter((x) => x.vcs === 'git')) {
        try {
          const out = await gitPull(p.path);
          results.push(`${p.name}: ${out.split('\n')[0]}`);
        } catch (err) {
          results.push(`${p.name}: error (${err.message.slice(0, 60)})`);
        }
      }
      summary = results.length ? results.join(' | ') : 'No Git repositories found in workspace.';
    } else if (item.type === 'daily_standup') {
      const team = getTeam();
      const online = team.filter((m) => m.status !== 'offline').length;
      const running = projects.filter((p) => p.running).map((p) => p.name);
      summary = `Team: ${online}/${team.length} online. Projects: ${projects.length} total (${running.length ? `running: ${running.join(', ')}` : 'none running'}).`;
    } else if (item.type === 'ai_code_review') {
      const notes = [];
      for (const p of filtered.slice(0, 3)) {
        if (p.vcs === 'git') {
          const diff = await getGitDiff(p.path);
          notes.push(`${p.name}: ${diff.status.length} modified file(s)`);
        } else {
          notes.push(`${p.name}: local (${p.stack.join(', ')})`);
        }
      }
      summary = notes.length ? `Reviewed ${notes.join(' | ')}` : 'No projects available for code review.';
    } else {
      const chatRes = await executeChatPrompt({
        employeeId: item.assigneeId,
        prompt: item.prompt || item.name,
        autoReply: true,
      });
      summary = (chatRes.replyMessage?.text || 'Completed').slice(0, 260);
    }
  } catch (err) {
    status = 'failed';
    summary = err.message;
  }

  const fresh = getAutomations();
  const target = fresh.find((a) => a.id === id);
  if (target) {
    target.lastRunAt = Date.now();
    target.lastStatus = status;
    target.lastSummary = summary;
    target.runs = [{ ts: startedAt, status, summary }, ...(target.runs || [])].slice(0, 20);
    saveAutomations(fresh);
    return target;
  }
  return item;
}

export function startAutomationScheduler() {
  if (schedulerTimer) return;
  schedulerTimer = setInterval(async () => {
    const list = getAutomations();
    const now = Date.now();
    for (const item of list) {
      if (!item.enabled || item.mode !== 'interval') continue;
      if (item.lastStatus === 'running') continue;
      const intervalMs = Math.max(1, Number(item.intervalMinutes || 60)) * 60 * 1000;
      if (!item.lastRunAt || now - item.lastRunAt >= intervalMs) {
        try {
          await runAutomationById(item.id);
        } catch {
          // handled inside runAutomationById
        }
      }
    }
  }, 30000);
}
