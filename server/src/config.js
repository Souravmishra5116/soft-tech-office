import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const SERVER_ROOT = path.resolve(__dirname, '..');
export const PROJECT_ROOT = path.resolve(SERVER_ROOT, '..');
export const DATA_DIR = path.join(SERVER_ROOT, 'data');
export const ENV_PATH = path.join(PROJECT_ROOT, '.env');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

dotenv.config({ path: ENV_PATH });

const EDITABLE_KEYS = [
  'WORKSPACE_DIR',
  'MANAGER_NAME',
  'MANAGER_TITLE',
  'THEME',
  'QUALITY_3D',
  'FIVE_HOUR_TOKEN_LIMIT',
  'WEEKLY_TOKEN_LIMIT',
  'LLM_PROVIDER',
  'OPENAI_API_KEY',
  'OPENAI_MODEL',
  'GEMINI_API_KEY',
  'GEMINI_MODEL',
  'ANTHROPIC_API_KEY',
  'ANTHROPIC_MODEL',
];

export function getEnvConfig() {
  return {
    port: Number(process.env.PORT || 3001),
    workspaceDir: process.env.WORKSPACE_DIR || 'D:\\Projects',
    managerName: process.env.MANAGER_NAME || 'Manish Maurya',
    managerTitle: process.env.MANAGER_TITLE || 'Engineering Manager',
    theme: process.env.THEME === 'dark' ? 'dark' : 'light',
    quality3D: process.env.QUALITY_3D === 'low' ? 'low' : 'high',
    fiveHourTokenLimit: Number(process.env.FIVE_HOUR_TOKEN_LIMIT || 250000),
    weeklyTokenLimit: Number(process.env.WEEKLY_TOKEN_LIMIT || 2000000),
    llmProvider: process.env.LLM_PROVIDER || 'auto',
    openaiApiKey: process.env.OPENAI_API_KEY || '',
    openaiModel: process.env.OPENAI_MODEL || 'gpt-4o-mini',
    geminiApiKey: process.env.GEMINI_API_KEY || '',
    geminiModel: process.env.GEMINI_MODEL || 'gemini-2.0-flash',
    anthropicApiKey: process.env.ANTHROPIC_API_KEY || '',
    anthropicModel: process.env.ANTHROPIC_MODEL || 'claude-3-5-sonnet-latest',
  };
}

function maskKey(key) {
  if (!key) return '';
  if (key.length <= 8) return '••••••••';
  return `${key.slice(0, 4)}••••${key.slice(-4)}`;
}

export function getPublicSettings() {
  const cfg = getEnvConfig();
  const activeProvider = resolveActiveProvider(cfg);
  return {
    workspaceDir: cfg.workspaceDir,
    managerName: cfg.managerName,
    managerTitle: cfg.managerTitle,
    theme: cfg.theme,
    quality3D: cfg.quality3D,
    fiveHourTokenLimit: cfg.fiveHourTokenLimit,
    weeklyTokenLimit: cfg.weeklyTokenLimit,
    llmProvider: cfg.llmProvider,
    activeProvider,
    openaiModel: cfg.openaiModel,
    geminiModel: cfg.geminiModel,
    anthropicModel: cfg.anthropicModel,
    keys: {
      openai: { hasKey: Boolean(cfg.openaiApiKey), masked: maskKey(cfg.openaiApiKey) },
      gemini: { hasKey: Boolean(cfg.geminiApiKey), masked: maskKey(cfg.geminiApiKey) },
      anthropic: { hasKey: Boolean(cfg.anthropicApiKey), masked: maskKey(cfg.anthropicApiKey) },
    },
  };
}

export function resolveActiveProvider(cfg = getEnvConfig()) {
  if (cfg.llmProvider === 'openai' && cfg.openaiApiKey) return 'openai';
  if (cfg.llmProvider === 'gemini' && cfg.geminiApiKey) return 'gemini';
  if (cfg.llmProvider === 'anthropic' && cfg.anthropicApiKey) return 'anthropic';
  if (cfg.llmProvider === 'local') return 'local';
  if (cfg.geminiApiKey) return 'gemini';
  if (cfg.openaiApiKey) return 'openai';
  if (cfg.anthropicApiKey) return 'anthropic';
  return 'local';
}

export function ensureWorkspaceDir() {
  const dir = getEnvConfig().workspaceDir;
  try {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    return dir;
  } catch (err) {
    console.warn(`Warning: unable to ensure workspace dir ${dir}: ${err.message}`);
    return dir;
  }
}

export function updateEnvSettings(patch = {}) {
  const map = {
    workspaceDir: 'WORKSPACE_DIR',
    managerName: 'MANAGER_NAME',
    managerTitle: 'MANAGER_TITLE',
    theme: 'THEME',
    quality3D: 'QUALITY_3D',
    fiveHourTokenLimit: 'FIVE_HOUR_TOKEN_LIMIT',
    weeklyTokenLimit: 'WEEKLY_TOKEN_LIMIT',
    llmProvider: 'LLM_PROVIDER',
    openaiApiKey: 'OPENAI_API_KEY',
    openaiModel: 'OPENAI_MODEL',
    geminiApiKey: 'GEMINI_API_KEY',
    geminiModel: 'GEMINI_MODEL',
    anthropicApiKey: 'ANTHROPIC_API_KEY',
    anthropicModel: 'ANTHROPIC_MODEL',
  };

  let existing = {};
  if (fs.existsSync(ENV_PATH)) {
    const content = fs.readFileSync(ENV_PATH, 'utf8');
    for (const line of content.split(/\r?\n/)) {
      const idx = line.indexOf('=');
      if (idx > 0 && !line.trim().startsWith('#')) {
        existing[line.slice(0, idx).trim()] = line.slice(idx + 1);
      }
    }
  }

  for (const [camel, envKey] of Object.entries(map)) {
    if (patch[camel] === undefined) continue;
    // Allow clearing API keys explicitly with "__CLEAR__" while ignoring empty masked inputs
    const value = String(patch[camel]);
    if (envKey.endsWith('_API_KEY')) {
      if (value === '__CLEAR__') {
        existing[envKey] = '';
        process.env[envKey] = '';
      } else if (value.trim() && !value.includes('••••')) {
        existing[envKey] = value.trim();
        process.env[envKey] = value.trim();
      }
      continue;
    }
    existing[envKey] = value.replace(/[\r\n]/g, '').trim();
    process.env[envKey] = existing[envKey];
  }

  const orderedKeys = ['PORT', ...EDITABLE_KEYS, ...Object.keys(existing).filter((k) => k !== 'PORT' && !EDITABLE_KEYS.includes(k))];
  const seen = new Set();
  const lines = [];
  for (const k of orderedKeys) {
    if (seen.has(k)) continue;
    seen.add(k);
    if (existing[k] !== undefined) {
      lines.push(`${k}=${existing[k]}`);
    }
  }

  fs.writeFileSync(ENV_PATH, lines.join('\n') + '\n', 'utf8');
  ensureWorkspaceDir();
  return getPublicSettings();
}
