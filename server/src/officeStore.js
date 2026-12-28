import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DATA_DIR, getEnvConfig } from './config.js';
import { broadcast } from './wsHub.js';

const TEAM_FILE = path.join(DATA_DIR, 'team.json');
const USAGE_FILE = path.join(DATA_DIR, 'tokenUsage.json');
const CHATS_FILE = path.join(DATA_DIR, 'chats.json');
const CHANGES_FILE = path.join(DATA_DIR, 'changes.json');
const AUTOMATIONS_FILE = path.join(DATA_DIR, 'automations.json');

const DEFAULT_TEAM = [
  {
    id: 'mgr-manish',
    name: 'Manish Maurya',
    role: 'Engineering Manager',
    skill: 'Architecture, Leadership, Code Review & Delivery',
    isManager: true,
    deskIndex: 0,
    mode: 'sit',
    status: 'online',
    suitColor: '#1e293b',
    shirtColor: '#f8fafc',
    tieColor: '#2563eb',
    skinTone: '#c68642',
    hairColor: '#18181b',
    hairStyle: 'short',
    gender: 'male',
    accentColor: '#2563eb',
  },
  {
    id: 'dev-priya',
    name: 'Priya Sharma',
    role: 'Senior Frontend Engineer',
    skill: 'React, Three.js, UI/UX, Tailwind CSS',
    isManager: false,
    deskIndex: 1,
    mode: 'sit',
    status: 'online',
    suitColor: '#312e81',
    shirtColor: '#eef2ff',
    tieColor: '#6366f1',
    skinTone: '#d49a6a',
    hairColor: '#1c1917',
    hairStyle: 'long',
    gender: 'female',
    accentColor: '#6366f1',
  },
  {
    id: 'dev-rahul',
    name: 'Rahul Verma',
    role: 'Backend & API Engineer',
    skill: 'Node.js, Express, WebSockets, Databases',
    isManager: false,
    deskIndex: 2,
    mode: 'sit',
    status: 'online',
    suitColor: '#0f172a',
    shirtColor: '#f8fafc',
    tieColor: '#0ea5e9',
    skinTone: '#b97745',
    hairColor: '#27272a',
    hairStyle: 'side',
    gender: 'male',
    accentColor: '#0ea5e9',
  },
  {
    id: 'dev-ananya',
    name: 'Ananya Patel',
    role: 'Full-Stack AI Engineer',
    skill: 'LLMs, Automation, Python, TypeScript',
    isManager: false,
    deskIndex: 3,
    mode: 'roam',
    status: 'online',
    suitColor: '#374151',
    shirtColor: '#fdf2f8',
    tieColor: '#ec4899',
    skinTone: '#d9a47a',
    hairColor: '#292524',
    hairStyle: 'bun',
    gender: 'female',
    accentColor: '#ec4899',
  },
  {
    id: 'dev-vikram',
    name: 'Vikram Singh',
    role: 'DevOps & QA Engineer',
    skill: 'Git, CI/CD, Testing, Debugging, Performance',
    isManager: false,
    deskIndex: 4,
    mode: 'sit',
    status: 'online',
    suitColor: '#1f2937',
    shirtColor: '#f0fdf4',
    tieColor: '#10b981',
    skinTone: '#ad6d3e',
    hairColor: '#171717',
    hairStyle: 'short',
    gender: 'male',
    accentColor: '#10b981',
  },
  {
    id: 'dev-neha',
    name: 'Neha Gupta',
    role: 'Mobile & Product Engineer',
    skill: 'Flutter, React Native, REST APIs, Docs',
    isManager: false,
    deskIndex: 5,
    mode: 'sit',
    status: 'online',
    suitColor: '#3f3f46',
    shirtColor: '#fffbeb',
    tieColor: '#f59e0b',
    skinTone: '#e0ac82',
    hairColor: '#2a1d14',
    hairStyle: 'bob',
    gender: 'female',
    accentColor: '#f59e0b',
  },
];

const SUIT_PALETTE = ['#1e293b', '#312e81', '#0f172a', '#374151', '#1f2937', '#334155', '#27272a'];
const ACCENT_PALETTE = ['#2563eb', '#6366f1', '#0ea5e9', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#14b8a6'];
const SKIN_PALETTE = ['#e0ac82', '#d49a6a', '#c68642', '#b97745', '#ad6d3e', '#f1c27d'];
const HAIR_PALETTE = ['#18181b', '#27272a', '#2a1d14', '#1c1917', '#3b2f2f'];
const HAIR_STYLES = ['short', 'side', 'long', 'bun', 'bob'];

function readJson(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) {
      fs.writeFileSync(filePath, JSON.stringify(fallback, null, 2), 'utf8');
      return structuredClone(fallback);
    }
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return structuredClone(fallback);
  }
}

function writeJson(filePath, data) {
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
}

// ---------- Team ----------
export function getTeam() {
  return readJson(TEAM_FILE, DEFAULT_TEAM);
}

export function saveTeam(team) {
  writeJson(TEAM_FILE, team);
  broadcast('team_updated', team);
  return team;
}

export function hireMember({ name, role, skill }) {
  const team = getTeam();
  const usedDesks = new Set(team.map((m) => m.deskIndex));
  let deskIndex = 0;
  while (usedDesks.has(deskIndex) && deskIndex < 12) deskIndex++;
  if (usedDesks.has(deskIndex)) deskIndex = team.length % 6;

  const idx = team.length;
  const accent = ACCENT_PALETTE[idx % ACCENT_PALETTE.length];
  const member = {
    id: `dev-${crypto.randomUUID().slice(0, 8)}`,
    name: String(name || 'New Developer').trim(),
    role: String(role || 'AI Software Engineer').trim(),
    skill: String(skill || 'Full-Stack Development').trim(),
    isManager: false,
    deskIndex,
    mode: 'sit',
    status: 'online',
    suitColor: SUIT_PALETTE[idx % SUIT_PALETTE.length],
    shirtColor: '#f8fafc',
    tieColor: accent,
    skinTone: SKIN_PALETTE[idx % SKIN_PALETTE.length],
    hairColor: HAIR_PALETTE[idx % HAIR_PALETTE.length],
    hairStyle: HAIR_STYLES[idx % HAIR_STYLES.length],
    gender: idx % 2 === 1 ? 'female' : 'male',
    accentColor: accent,
  };
  team.push(member);
  saveTeam(team);
  return member;
}

export function removeMember(id) {
  const team = getTeam();
  const target = team.find((m) => m.id === id);
  if (!target) throw new Error('Team member not found');
  if (target.isManager) throw new Error('Cannot remove the Manager');
  const next = team.filter((m) => m.id !== id);
  saveTeam(next);
  return { removed: target, team: next };
}

export function setMemberMode(id, mode) {
  const validMode = mode === 'roam' ? 'roam' : 'sit';
  const team = getTeam();
  const member = team.find((m) => m.id === id);
  if (!member) throw new Error('Team member not found');
  member.mode = validMode;
  saveTeam(team);
  broadcast('employee_mode', { id: member.id, name: member.name, mode: validMode });
  return member;
}

export function setMemberStatus(id, status, activity = '') {
  const team = getTeam();
  const member = team.find((m) => m.id === id);
  if (!member) return null;
  member.status = status;
  member.activity = activity;
  saveTeam(team);
  broadcast('agent_status', { id: member.id, name: member.name, status, activity });
  return member;
}

export function setAllMembersMode(mode) {
  const validMode = mode === 'roam' ? 'roam' : 'sit';
  const team = getTeam();
  for (const m of team) {
    m.mode = validMode;
  }
  saveTeam(team);
  broadcast('employee_mode', { all: true, mode: validMode });
  return team;
}

// ---------- Chats ----------
export function getChats() {
  return readJson(CHATS_FILE, {});
}

export function getChatThread(employeeId) {
  const chats = getChats();
  return chats[employeeId] || [];
}

export function appendChatMessage(employeeId, message) {
  const chats = getChats();
  if (!chats[employeeId]) chats[employeeId] = [];
  const entry = {
    id: crypto.randomUUID(),
    ts: Date.now(),
    ...message,
  };
  chats[employeeId].push(entry);
  if (chats[employeeId].length > 150) {
    chats[employeeId] = chats[employeeId].slice(-150);
  }
  writeJson(CHATS_FILE, chats);
  broadcast('chat_message', { employeeId, message: entry });
  return entry;
}

export function clearChatThread(employeeId) {
  const chats = getChats();
  chats[employeeId] = [];
  writeJson(CHATS_FILE, chats);
  broadcast('chat_cleared', { employeeId });
  return [];
}

// ---------- Token Usage ----------
const FIVE_HOURS_MS = 5 * 60 * 60 * 1000;
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export function getTokenUsageRaw() {
  return readJson(USAGE_FILE, { events: [] });
}

export function recordTokenUsage({ inputTokens = 0, outputTokens = 0, provider = 'local', model = 'local-agent', employeeId = '' }) {
  const total = Math.max(0, Math.round(inputTokens + outputTokens));
  if (total === 0) return getTokenUsageSummary();
  const data = getTokenUsageRaw();
  const now = Date.now();
  data.events.push({
    ts: now,
    inputTokens: Math.round(inputTokens),
    outputTokens: Math.round(outputTokens),
    total,
    provider,
    model,
    employeeId,
  });
  // Keep 14 days of history
  const cutoff = now - 14 * 24 * 60 * 60 * 1000;
  data.events = data.events.filter((e) => e.ts >= cutoff);
  writeJson(USAGE_FILE, data);
  const summary = getTokenUsageSummary();
  broadcast('token_usage', summary);
  return summary;
}

export function getTokenUsageSummary() {
  const cfg = getEnvConfig();
  const data = getTokenUsageRaw();
  const now = Date.now();
  let fiveHourUsed = 0;
  let weeklyUsed = 0;
  let fiveHourCalls = 0;
  let weeklyCalls = 0;
  let oldestFiveHour = now;
  let oldestWeekly = now;

  for (const e of data.events || []) {
    if (now - e.ts <= FIVE_HOURS_MS) {
      fiveHourUsed += e.total || 0;
      fiveHourCalls++;
      if (e.ts < oldestFiveHour) oldestFiveHour = e.ts;
    }
    if (now - e.ts <= SEVEN_DAYS_MS) {
      weeklyUsed += e.total || 0;
      weeklyCalls++;
      if (e.ts < oldestWeekly) oldestWeekly = e.ts;
    }
  }

  return {
    fiveHour: {
      used: fiveHourUsed,
      limit: cfg.fiveHourTokenLimit,
      pct: Math.min(100, cfg.fiveHourTokenLimit > 0 ? Math.round((fiveHourUsed / cfg.fiveHourTokenLimit) * 1000) / 10 : 0),
      calls: fiveHourCalls,
      resetsAt: fiveHourCalls > 0 ? oldestFiveHour + FIVE_HOURS_MS : now + FIVE_HOURS_MS,
    },
    weekly: {
      used: weeklyUsed,
      limit: cfg.weeklyTokenLimit,
      pct: Math.min(100, cfg.weeklyTokenLimit > 0 ? Math.round((weeklyUsed / cfg.weeklyTokenLimit) * 1000) / 10 : 0),
      calls: weeklyCalls,
      resetsAt: weeklyCalls > 0 ? oldestWeekly + SEVEN_DAYS_MS : now + SEVEN_DAYS_MS,
    },
    recentEvents: (data.events || []).slice(-12).reverse(),
  };
}

export function resetTokenUsage() {
  writeJson(USAGE_FILE, { events: [] });
  const summary = getTokenUsageSummary();
  broadcast('token_usage', summary);
  return summary;
}

// ---------- Changes Log (AI Agent Edits) ----------
export function getChangesLog(projectId = null) {
  const all = readJson(CHANGES_FILE, []);
  if (!projectId) return all;
  return all.filter((c) => c.projectId === projectId);
}

export function logFileChange({ projectId, filePath, action, summary, author }) {
  const all = readJson(CHANGES_FILE, []);
  const entry = {
    id: crypto.randomUUID(),
    ts: Date.now(),
    projectId,
    filePath,
    action,
    summary,
    author,
  };
  all.unshift(entry);
  const trimmed = all.slice(0, 300);
  writeJson(CHANGES_FILE, trimmed);
  broadcast('changes_updated', { projectId, entry });
  return entry;
}

// ---------- Automations ----------
const DEFAULT_AUTOMATIONS = [
  {
    id: 'auto-daily-standup',
    name: 'Daily Standup Summary',
    type: 'daily_standup',
    prompt: 'Summarize team status, running projects, and top priorities for Manish Maurya.',
    targetProject: '',
    assigneeId: 'dev-ananya',
    mode: 'manual',
    intervalMinutes: 1440,
    enabled: true,
    lastRunAt: null,
    lastStatus: 'idle',
    lastSummary: '',
    runs: [],
  },
  {
    id: 'auto-workspace-scan',
    name: 'Workspace Health Scan',
    type: 'workspace_scan',
    prompt: 'Scan all projects in the workspace for missing packages or git changes.',
    targetProject: '',
    assigneeId: 'dev-vikram',
    mode: 'interval',
    intervalMinutes: 60,
    enabled: false,
    lastRunAt: null,
    lastStatus: 'idle',
    lastSummary: '',
    runs: [],
  },
];

export function getAutomations() {
  return readJson(AUTOMATIONS_FILE, DEFAULT_AUTOMATIONS);
}

export function saveAutomations(list) {
  writeJson(AUTOMATIONS_FILE, list);
  broadcast('automation_updated', list);
  return list;
}
