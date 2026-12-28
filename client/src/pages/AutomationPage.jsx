import React, { useCallback, useEffect, useState } from 'react';
import {
  Sparkles,
  Play,
  Trash2,
  Plus,
  Clock,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Zap,
} from 'lucide-react';
import { api } from '../api/client.js';
import { useOffice } from '../context/OfficeContext.jsx';
import { Modal } from '../components/Modal.jsx';

const TYPE_LABELS = {
  ai_code_review: 'AI Code Review',
  package_audit: 'Package Audit',
  daily_standup: 'Daily Standup',
  workspace_scan: 'Workspace Scan',
  git_pull_summary: 'Git Pull + Summary',
  custom_prompt: 'Custom AI Prompt',
};

const EXAMPLES = [
  'Har 30 min workspace scan karo',
  'Daily standup summary bhejo',
  'Package audit run karo',
  'Every 60 min git pull + summary',
];

export function AutomationPage() {
  const { team, lastWsEvent, showToast } = useOffice();
  const [list, setList] = useState([]);
  const [nlPrompt, setNlPrompt] = useState('');
  const [parsing, setParsing] = useState(false);
  const [runningId, setRunningId] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    name: '',
    type: 'workspace_scan',
    prompt: '',
    assigneeId: 'dev-ananya',
    mode: 'manual',
    intervalMinutes: 60,
    enabled: false,
  });

  const load = useCallback(async () => {
    try {
      const res = await api.getAutomations();
      setList(res.automations || []);
    } catch (err) {
      showToast(err.message, 'error');
    }
  }, [showToast]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (lastWsEvent?.type === 'automation_updated' && Array.isArray(lastWsEvent.payload)) {
      setList(lastWsEvent.payload);
    }
  }, [lastWsEvent]);

  const handleCreateWithAI = async (e) => {
    e.preventDefault();
    if (!nlPrompt.trim() || parsing) return;
    setParsing(true);
    try {
      const { parsed } = await api.parseAutomation(nlPrompt);
      const res = await api.createAutomation(parsed);
      setList(res.automations || []);
      setNlPrompt('');
      showToast(`Created "${parsed.name}"!`, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setParsing(false);
    }
  };

  const handleSaveForm = async (e) => {
    e.preventDefault();
    try {
      const res = await api.createAutomation(form);
      setList(res.automations || []);
      setModalOpen(false);
      showToast('Automation created!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleRun = async (id) => {
    setRunningId(id);
    try {
      const res = await api.runAutomation(id);
      setList(res.automations || []);
      showToast(`Finished: ${res.automation.name}`, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setRunningId(null);
    }
  };

  const handleToggle = async (item) => {
    try {
      const res = await api.updateAutomation(item.id, { enabled: !item.enabled });
      setList(res.automations || []);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDelete = async (id) => {
    try {
      const res = await api.deleteAutomation(id);
      setList(res.automations || []);
      showToast('Automation deleted', 'info');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="h-full overflow-y-auto st-page-bg">
      <div className="max-w-7xl mx-auto p-6 md:p-8 space-y-6 animate-fade-in">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              AI Automation
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
              Schedule manual or interval workflows in English, Hinglish, or Hindi.
            </p>
          </div>
          <button onClick={() => setModalOpen(true)} className="st-btn-secondary">
            <Plus className="w-4 h-4" />
            Manual Form
          </button>
        </div>

        {/* Create with AI Hero Card */}
        <div className="p-[1.5px] rounded-3xl st-ai-border shadow-elevated">
          <div className="rounded-[22px] p-5 bg-white/95 dark:bg-slate-950/95 space-y-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white flex items-center justify-center shadow-sm">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-extrabold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                  Create with AI
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Describe any schedule or check naturally — English, Hinglish, or Hindi.
                </div>
              </div>
            </div>

            <form onSubmit={handleCreateWithAI} className="flex flex-wrap gap-2.5">
              <input
                value={nlPrompt}
                onChange={(e) => setNlPrompt(e.target.value)}
                placeholder='e.g. "Har 30 min workspace scan karo" or "Daily standup summary bhejo"'
                className="st-input flex-1 min-w-[240px]"
              />
              <button type="submit" disabled={parsing || !nlPrompt.trim()} className="st-btn-primary px-5 py-2.5">
                {parsing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Zap className="w-3.5 h-3.5" />}
                Create Workflow
              </button>
            </form>

            <div className="flex flex-wrap gap-1.5">
              {EXAMPLES.map((ex) => (
                <button
                  key={ex}
                  type="button"
                  onClick={() => setNlPrompt(ex)}
                  className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-slate-100 hover:bg-blue-50 hover:text-blue-600 dark:bg-slate-900 dark:hover:bg-blue-950/60 dark:hover:text-blue-300 text-slate-600 dark:text-slate-300 border border-slate-200/70 dark:border-slate-800 transition"
                >
                  {ex}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Automations Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {list.map((item) => (
            <div key={item.id} className="st-card p-5 space-y-3.5 hover:shadow-elevated transition flex flex-col">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display font-bold text-sm text-slate-900 dark:text-white">{item.name}</h3>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-100 dark:border-blue-900/60">
                      {TYPE_LABELS[item.type] || item.type}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">{item.prompt}</p>
                </div>

                {/* iOS-style Toggle Switch */}
                <button
                  type="button"
                  role="switch"
                  aria-checked={item.enabled}
                  onClick={() => handleToggle(item)}
                  title={item.enabled ? 'Disable schedule' : 'Enable schedule'}
                  className={`relative w-11 h-6 rounded-full shrink-0 transition-colors ${
                    item.enabled ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${
                      item.enabled ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800/80">
                  <Clock className="w-3 h-3 text-blue-500" />
                  {item.mode === 'interval' ? `Every ${item.intervalMinutes} min` : 'Manual'}
                </span>
                {item.lastRunAt && (
                  <span className="inline-flex items-center gap-1">
                    {item.lastStatus === 'success' ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                    ) : item.lastStatus === 'failed' ? (
                      <AlertCircle className="w-3.5 h-3.5 text-red-500" />
                    ) : null}
                    Last run: {new Date(item.lastRunAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                )}
              </div>

              {item.lastSummary && (
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60 text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                  {item.lastSummary}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 mt-auto border-t border-slate-100 dark:border-slate-800">
                <button
                  onClick={() => handleRun(item.id)}
                  disabled={runningId === item.id || item.lastStatus === 'running'}
                  className="st-btn-primary py-1.5 px-3"
                >
                  {runningId === item.id || item.lastStatus === 'running' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Play className="w-3.5 h-3.5" />
                  )}
                  Run Now
                </button>
                <button
                  onClick={() => handleDelete(item.id)}
                  className="p-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-400 hover:text-red-600 hover:border-red-200 hover:bg-red-50 dark:hover:bg-red-950/40 transition"
                  aria-label="Delete automation"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Manual Automation Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Create Automation">
        <form onSubmit={handleSaveForm} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">Name</label>
            <input
              required
              autoFocus
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. Hourly Package Audit"
              className="st-input"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">Type</label>
              <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className="st-input">
                {Object.entries(TYPE_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">Assignee</label>
              <select value={form.assigneeId} onChange={(e) => setForm({ ...form, assigneeId: e.target.value })} className="st-input">
                {team.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">Trigger Mode</label>
              <select
                value={form.mode}
                onChange={(e) => setForm({ ...form, mode: e.target.value, enabled: e.target.value === 'interval' })}
                className="st-input"
              >
                <option value="manual">Manual</option>
                <option value="interval">Interval Schedule</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">Interval (minutes)</label>
              <input
                type="number"
                min={1}
                disabled={form.mode !== 'interval'}
                value={form.intervalMinutes}
                onChange={(e) => setForm({ ...form, intervalMinutes: Number(e.target.value) })}
                className="st-input disabled:opacity-50"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">Instructions / Prompt</label>
            <textarea
              rows={3}
              value={form.prompt}
              onChange={(e) => setForm({ ...form, prompt: e.target.value })}
              placeholder="What should this automation check or do?"
              className="st-input"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="st-btn-secondary">
              Cancel
            </button>
            <button type="submit" className="st-btn-primary">
              Save Automation
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
