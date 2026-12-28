import React, { useEffect, useState } from 'react';
import {
  Save,
  RotateCcw,
  KeyRound,
  Loader2,
  ShieldCheck,
  UserCircle2,
  Sun,
  Moon,
  Sparkles,
  Gauge,
  Check,
  Monitor,
  Wrench,
  Utensils,
} from 'lucide-react';
import { useOffice } from '../context/OfficeContext.jsx';
import { ALL_ANIM_NAMES } from '../office3d/characterAnimations.js';
import { api } from '../api/client.js';

export function SettingsPage() {
  const {
    team,
    selectedEmployeeId,
    setPreviewAnimRequest,
    setTaskStates,
    forceLunch,
    setForceLunch,
    settings,
    setSettings,
    tokenUsage,
    setTokenUsage,
    showToast,
  } = useOffice();
  const [form, setForm] = useState({
    managerName: '',
    managerTitle: '',
    workspaceDir: '',
    theme: 'light',
    quality3D: 'high',
    fiveHourTokenLimit: 250000,
    weeklyTokenLimit: 2000000,
    llmProvider: 'auto',
    openaiModel: 'gpt-4o-mini',
    geminiModel: 'gemini-2.0-flash',
    anthropicModel: 'claude-3-5-sonnet-latest',
    openaiApiKey: '',
    geminiApiKey: '',
    anthropicApiKey: '',
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm((prev) => ({
      ...prev,
      managerName: settings.managerName || 'Manish Maurya',
      managerTitle: settings.managerTitle || 'Engineering Manager',
      workspaceDir: settings.workspaceDir || 'D:\\Projects',
      theme: settings.theme || 'light',
      quality3D: settings.quality3D || 'high',
      fiveHourTokenLimit: settings.fiveHourTokenLimit || 250000,
      weeklyTokenLimit: settings.weeklyTokenLimit || 2000000,
      llmProvider: settings.llmProvider || 'auto',
      openaiModel: settings.openaiModel || 'gpt-4o-mini',
      geminiModel: settings.geminiModel || 'gemini-2.0-flash',
      anthropicModel: settings.anthropicModel || 'claude-3-5-sonnet-latest',
    }));
  }, [settings]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { ...form };
      if (!payload.openaiApiKey.trim()) delete payload.openaiApiKey;
      if (!payload.geminiApiKey.trim()) delete payload.geminiApiKey;
      if (!payload.anthropicApiKey.trim()) delete payload.anthropicApiKey;
      const res = await api.saveSettings(payload);
      setSettings(res.settings);
      if (res.tokenUsage) setTokenUsage(res.tokenUsage);
      setForm((f) => ({ ...f, openaiApiKey: '', geminiApiKey: '', anthropicApiKey: '' }));
      showToast('Settings saved locally to .env!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleResetUsage = async () => {
    try {
      const next = await api.resetUsage();
      setTokenUsage(next);
      showToast('Token usage counters reset', 'info');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="h-full overflow-y-auto st-page-bg">
      <div className="max-w-4xl mx-auto p-6 md:p-8 space-y-6 animate-fade-in">
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Settings
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
            Configure profile, workspace path, 3D rendering quality, token limits, and local{' '}
            <span className="font-mono px-1.5 py-0.5 rounded bg-white/80 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
              .env
            </span>{' '}
            API keys.
          </p>
        </div>

        <form onSubmit={handleSave} className="space-y-5">
          {/* Profile & Workspace */}
          <div className="st-card p-5 space-y-4">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <UserCircle2 className="w-4 h-4 text-blue-500" />
              Profile & Workspace
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1.5">Manager Name</label>
                <input
                  value={form.managerName}
                  onChange={(e) => setForm({ ...form, managerName: e.target.value })}
                  className="st-input"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1.5">Title</label>
                <input
                  value={form.managerTitle}
                  onChange={(e) => setForm({ ...form, managerTitle: e.target.value })}
                  className="st-input"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 mb-1.5">
                Workspace Directory (`WORKSPACE_DIR`)
              </label>
              <input
                value={form.workspaceDir}
                onChange={(e) => setForm({ ...form, workspaceDir: e.target.value })}
                className="st-input font-mono text-xs"
              />
            </div>
          </div>

          {/* Visual Appearance & 3D Engine */}
          <div className="st-card p-5 space-y-4">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Monitor className="w-4 h-4 text-indigo-500" />
              Appearance & 3D Engine
            </h2>

            <div>
              <label className="block text-xs font-bold text-slate-500 mb-2">Theme</label>
              <div className="grid grid-cols-2 gap-3">
                {[
                  { key: 'light', label: 'Daylight Office', desc: 'Bright sunlit studio', icon: Sun, swatch: 'from-sky-100 via-white to-amber-50' },
                  { key: 'dark', label: 'Studio Night', desc: 'Cozy LED dark mode', icon: Moon, swatch: 'from-slate-950 via-slate-900 to-blue-950' },
                ].map(({ key, label, desc, icon: Icon, swatch }) => {
                  const active = form.theme === key;
                  return (
                    <button
                      type="button"
                      key={key}
                      onClick={() => setForm({ ...form, theme: key })}
                      className={`relative p-3 rounded-2xl border-2 text-left transition ${
                        active
                          ? 'border-blue-600 bg-blue-50/40 dark:bg-blue-950/30 shadow-sm'
                          : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <div className={`h-12 rounded-xl bg-gradient-to-br ${swatch} border border-slate-200/60 dark:border-slate-700/60 mb-2.5 flex items-center justify-center`}>
                        <Icon className={`w-5 h-5 ${key === 'dark' ? 'text-sky-400' : 'text-amber-500'}`} />
                      </div>
                      <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center justify-between">
                        {label}
                        {active && <Check className="w-3.5 h-3.5 text-blue-600" />}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">{desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-500 mb-2">3D Rendering Quality</label>
              <div className="grid grid-cols-2 gap-3">
                {[
                  { key: 'high', label: 'High Quality', desc: 'Shadows, 2× DPR & antialiasing' },
                  { key: 'low', label: 'Performance', desc: 'Lighter GPU usage for laptops' },
                ].map(({ key, label, desc }) => {
                  const active = form.quality3D === key;
                  return (
                    <button
                      type="button"
                      key={key}
                      onClick={() => setForm({ ...form, quality3D: key })}
                      className={`p-3 rounded-2xl border-2 text-left transition ${
                        active
                          ? 'border-blue-600 bg-blue-50/40 dark:bg-blue-950/30'
                          : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center justify-between">
                        <span className="flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5 text-blue-500" />
                          {label}
                        </span>
                        {active && <Check className="w-3.5 h-3.5 text-blue-600" />}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Usage Limits */}
          <div className="st-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Gauge className="w-4 h-4 text-emerald-500" />
                Token Usage Limits
              </h2>
              <button type="button" onClick={handleResetUsage} className="st-btn-secondary py-1.5 px-3 text-[11px]">
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Usage ({tokenUsage.weekly?.used || 0} wk)
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1.5">5-Hour Token Limit</label>
                <input
                  type="number"
                  value={form.fiveHourTokenLimit}
                  onChange={(e) => setForm({ ...form, fiveHourTokenLimit: Number(e.target.value) })}
                  className="st-input font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1.5">Weekly Token Limit</label>
                <input
                  type="number"
                  value={form.weeklyTokenLimit}
                  onChange={(e) => setForm({ ...form, weeklyTokenLimit: Number(e.target.value) })}
                  className="st-input font-mono"
                />
              </div>
            </div>
          </div>

          {/* AI API Keys */}
          <div className="st-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-blue-500" />
                LLM API Keys (Local `.env`)
              </h2>
              <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200/70 dark:border-emerald-800/60 px-2.5 py-1 rounded-full flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" />
                Active: {settings.activeProvider || 'local'}
              </span>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-500 mb-1.5">Preferred Provider</label>
              <select
                value={form.llmProvider}
                onChange={(e) => setForm({ ...form, llmProvider: e.target.value })}
                className="st-input"
              >
                <option value="auto">Auto (use first configured key, else built-in local agent)</option>
                <option value="gemini">Google Gemini</option>
                <option value="openai">OpenAI</option>
                <option value="anthropic">Anthropic Claude</option>
                <option value="local">Local Agent Only (zero API usage)</option>
              </select>
            </div>

            {[
              {
                keyField: 'geminiApiKey',
                modelField: 'geminiModel',
                label: 'Gemini API Key',
                modelLabel: 'Gemini Model',
                placeholder: 'AIza...',
                info: settings.keys?.gemini,
              },
              {
                keyField: 'openaiApiKey',
                modelField: 'openaiModel',
                label: 'OpenAI API Key',
                modelLabel: 'OpenAI Model',
                placeholder: 'sk-...',
                info: settings.keys?.openai,
              },
              {
                keyField: 'anthropicApiKey',
                modelField: 'anthropicModel',
                label: 'Anthropic API Key',
                modelLabel: 'Anthropic Model',
                placeholder: 'sk-ant-...',
                info: settings.keys?.anthropic,
              },
            ].map((p) => (
              <div
                key={p.keyField}
                className="grid grid-cols-1 md:grid-cols-2 gap-3.5 p-3.5 rounded-2xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-800"
              >
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1.5">
                    {p.label}{' '}
                    {p.info?.hasKey && (
                      <span className="text-emerald-600 dark:text-emerald-400 font-mono font-semibold">
                        ({p.info.masked})
                      </span>
                    )}
                  </label>
                  <input
                    type="password"
                    value={form[p.keyField]}
                    onChange={(e) => setForm({ ...form, [p.keyField]: e.target.value })}
                    placeholder={p.info?.hasKey ? 'Enter new key to replace' : p.placeholder}
                    className="st-input font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 mb-1.5">{p.modelLabel}</label>
                  <input
                    value={form[p.modelField]}
                    onChange={(e) => setForm({ ...form, [p.modelField]: e.target.value })}
                    className="st-input font-mono text-xs"
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end pb-4">
            <button type="submit" disabled={saving} className="st-btn-primary px-6 py-3 text-sm">
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              Save Settings
            </button>
          </div>
        </form>

        {/* Developer Controls (moved from main 3D screen for clean UI) */}
        <div className="st-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Wrench className="w-4 h-4 text-indigo-500" />
              Developer Controls (3D Simulation Testing)
            </h2>
            <span className="text-[11px] font-medium text-slate-500">
              Target: {team.find((m) => m.id === selectedEmployeeId)?.name || team[0]?.name || 'None'}
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-500 mb-1.5">Test Animation</label>
              <select
                defaultValue=""
                onChange={(e) => {
                  const anim = e.target.value;
                  const targetId = selectedEmployeeId || team[0]?.id;
                  if (!anim || !targetId) return;
                  setPreviewAnimRequest({ id: targetId, anim, nonce: Date.now() });
                  showToast(`Queued "${anim}" preview — switch to 3D Office to view!`, 'info');
                  e.target.value = '';
                }}
                className="st-input text-xs"
              >
                <option value="">Select animation...</option>
                {ALL_ANIM_NAMES.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 mb-1.5">Task State Override</label>
              <select
                defaultValue=""
                onChange={(e) => {
                  const st = e.target.value;
                  const targetId = selectedEmployeeId || team[0]?.id;
                  if (!st || !targetId) return;
                  const msgMap = {
                    WORKING: 'Implementing feature...',
                    STUCK: 'Build failed: ReferenceError!',
                    DONE: 'Build passed · 0 errors ✓',
                    IDLE: 'Back to normal',
                  };
                  setTaskStates((prev) => ({
                    ...prev,
                    [targetId]: { state: st, message: msgMap[st] || '', ts: Date.now() },
                  }));
                  showToast(`Set task state "${st}" — switch to 3D Office to view!`, 'info');
                  e.target.value = '';
                }}
                className="st-input text-xs"
              >
                <option value="">Select state...</option>
                <option value="WORKING">Working</option>
                <option value="STUCK">Stuck / Red Error</option>
                <option value="DONE">Done / Green Pass</option>
                <option value="IDLE">Idle Reset</option>
              </select>
            </div>
            <div className="flex flex-col justify-end">
              <button
                type="button"
                onClick={() => {
                  setForceLunch((v) => !v);
                  showToast(!forceLunch ? 'Lunch Time preview ON' : 'Lunch Time preview OFF', 'info');
                }}
                className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold border transition ${
                  forceLunch
                    ? 'bg-rose-600 text-white border-rose-500 shadow-sm'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                }`}
              >
                <Utensils className="w-3.5 h-3.5" />
                {forceLunch ? 'Lunch Preview: ON' : 'Lunch Preview: OFF'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
