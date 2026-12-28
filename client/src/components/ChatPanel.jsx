import React, { useEffect, useRef, useState } from 'react';
import {
  Send,
  Trash2,
  Loader2,
  Wrench,
  AlertTriangle,
  Armchair,
  Footprints,
  Sparkles,
  CheckCircle2,
  FolderGit2,
  Terminal,
  Bot,
} from 'lucide-react';
import { useOffice } from '../context/OfficeContext.jsx';
import { api } from '../api/client.js';

function renderFormattedText(text = '') {
  const parts = String(text).split(/(```[\s\S]*?```)/g);
  return parts.map((chunk, i) => {
    if (chunk.startsWith('```') && chunk.endsWith('```')) {
      const code = chunk.replace(/^```\w*\n?/, '').replace(/```$/, '');
      return (
        <pre
          key={i}
          className="my-2 p-3 rounded-xl bg-slate-950 text-sky-100 border border-slate-800 font-mono text-[11px] leading-relaxed overflow-x-auto whitespace-pre-wrap"
        >
          {code}
        </pre>
      );
    }
    const inlineParts = chunk.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g);
    return (
      <span key={i} className="whitespace-pre-wrap">
        {inlineParts.map((seg, j) => {
          if (seg.startsWith('**') && seg.endsWith('**')) {
            return (
              <strong key={j} className="font-semibold">
                {seg.slice(2, -2)}
              </strong>
            );
          }
          if (seg.startsWith('`') && seg.endsWith('`')) {
            return (
              <code
                key={j}
                className="px-1.5 py-0.5 rounded-md bg-slate-200/70 dark:bg-slate-700/80 font-mono text-[11px]"
              >
                {seg.slice(1, -1)}
              </code>
            );
          }
          if (seg.startsWith('*') && seg.endsWith('*')) {
            return <em key={j}>{seg.slice(1, -1)}</em>;
          }
          return seg;
        })}
      </span>
    );
  });
}

const QUICK_PROMPTS = [
  { label: 'List projects', prompt: 'List all projects', icon: FolderGit2 },
  { label: 'Sab roam kro', prompt: 'Sab roam kro', icon: Footprints },
  { label: 'Sab seat par', prompt: 'Sab seat par jao', icon: Armchair },
  { label: 'New demo site', prompt: 'Create project demo-site', icon: Terminal },
];

export function ChatPanel() {
  const {
    team,
    selectedEmployeeId,
    setSelectedEmployeeId,
    focusEmployee,
    setTokenUsage,
    setTeam,
    lastWsEvent,
    showToast,
  } = useOffice();

  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [modeBusy, setModeBusy] = useState(false);
  const [deletingKey, setDeletingKey] = useState(null);
  const [confirmedCards, setConfirmedCards] = useState({});
  const scrollRef = useRef(null);

  const employee = team.find((m) => m.id === selectedEmployeeId) || team[0];

  useEffect(() => {
    if (!employee?.id) return;
    let cancelled = false;
    api
      .getChat(employee.id)
      .then((res) => {
        if (!cancelled) setMessages(res.messages || []);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [employee?.id]);

  useEffect(() => {
    if (!lastWsEvent || !employee?.id) return;
    if (lastWsEvent.type === 'chat_message' && lastWsEvent.payload?.employeeId === employee.id) {
      const incoming = lastWsEvent.payload.message;
      setMessages((prev) => (prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming]));
    } else if (lastWsEvent.type === 'chat_cleared' && lastWsEvent.payload?.employeeId === employee.id) {
      setMessages([]);
    }
  }, [lastWsEvent, employee?.id]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, sending]);

  const handleSend = async (customPrompt) => {
    const prompt = (customPrompt ?? input).trim();
    if (!prompt || !employee || sending) return;
    setInput('');
    setSending(true);
    try {
      const res = await api.executeChat(employee.id, prompt);
      if (res.tokenUsage) setTokenUsage(res.tokenUsage);
      if (res.team) setTeam(res.team);
      setMessages((prev) => {
        const next = [...prev];
        if (res.userMessage && !next.some((m) => m.id === res.userMessage.id)) next.push(res.userMessage);
        if (res.replyMessage && !next.some((m) => m.id === res.replyMessage.id)) next.push(res.replyMessage);
        return next;
      });
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSending(false);
    }
  };

  const handleClear = async () => {
    if (!employee || sending) return;
    try {
      await api.clearChat(employee.id);
      setMessages([]);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const toggleEmployeeMode = async (targetMode) => {
    if (!employee || modeBusy) return;
    setModeBusy(true);
    try {
      const res = await api.setMemberMode(employee.id, targetMode);
      setTeam(res.team);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setModeBusy(false);
    }
  };

  const handleConfirmDeleteProjects = async (cardKey, projects) => {
    setDeletingKey(cardKey);
    try {
      for (const p of projects) {
        await api.deleteProject(p.id);
      }
      setConfirmedCards((prev) => ({ ...prev, [cardKey]: 'deleted' }));
      showToast(`Deleted ${projects.map((p) => p.name).join(', ')}`, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setDeletingKey(null);
    }
  };

  const empInitials = (employee?.name || 'AI')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <aside className="w-[388px] shrink-0 h-full flex flex-col bg-white/95 dark:bg-slate-950/95 border-l border-slate-200/80 dark:border-slate-800/80 backdrop-blur-xl">
      {/* Header & Active Agent Card */}
      <div className="p-4 border-b border-slate-200/70 dark:border-slate-800/70 space-y-3 bg-gradient-to-b from-slate-50/80 to-white dark:from-slate-900/60 dark:to-slate-950">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative shrink-0">
              <div
                className="w-10 h-10 rounded-2xl flex items-center justify-center text-white text-xs font-extrabold shadow-md"
                style={{
                  background: `linear-gradient(135deg, ${employee?.accentColor || '#2563eb'}, #0ea5e9)`,
                }}
              >
                {empInitials}
              </div>
              <span
                className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white dark:border-slate-950 ${
                  employee?.status === 'working'
                    ? 'bg-amber-400 animate-ping'
                    : employee?.mode === 'roam'
                    ? 'bg-emerald-500'
                    : 'bg-blue-500'
                }`}
              />
              <span
                className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white dark:border-slate-950 ${
                  employee?.status === 'working'
                    ? 'bg-amber-400'
                    : employee?.mode === 'roam'
                    ? 'bg-emerald-500'
                    : 'bg-blue-500'
                }`}
              />
            </div>

            <div className="min-w-0">
              <div className="text-sm font-bold text-slate-900 dark:text-white truncate flex items-center gap-1.5">
                {employee?.name || 'AI Developer'}
                {employee?.status === 'working' && (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-500 shrink-0" />
                )}
              </div>
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
                {employee?.status === 'working'
                  ? employee.activity || 'working...'
                  : employee?.role || 'Autonomous Agent'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={() => toggleEmployeeMode('sit')}
              disabled={modeBusy || !employee}
              title="Sit at Desk"
              aria-label="Sit at Desk"
              className={`p-2 rounded-xl border transition active:scale-95 disabled:opacity-50 ${
                employee?.mode === 'sit'
                  ? 'bg-blue-600 border-blue-500 text-white shadow-sm'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {modeBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Armchair className="w-3.5 h-3.5" />}
            </button>
            <button
              onClick={() => toggleEmployeeMode('roam')}
              disabled={modeBusy || !employee}
              title="Roam Office"
              aria-label="Roam Office"
              className={`p-2 rounded-xl border transition active:scale-95 disabled:opacity-50 ${
                employee?.mode === 'roam'
                  ? 'bg-emerald-600 border-emerald-500 text-white shadow-sm'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Footprints className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={handleClear}
              disabled={sending}
              title="Clear Chat"
              aria-label="Clear Chat"
              className="p-2 rounded-xl border bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-400 hover:text-red-500 hover:border-red-200 hover:bg-red-50 dark:hover:bg-red-950/40 dark:hover:border-red-900/70 transition active:scale-95 disabled:opacity-50"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Team Member Pill Selector */}
        <div className="flex gap-1.5 overflow-x-auto pb-0.5">
          {team.map((m) => {
            const active = m.id === employee?.id;
            return (
              <button
                key={m.id}
                onClick={() => {
                  setSelectedEmployeeId(m.id);
                  focusEmployee(m);
                }}
                className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold whitespace-nowrap border transition-all flex items-center gap-1.5 shrink-0 ${
                  active
                    ? 'bg-slate-900 text-white border-slate-900 dark:bg-blue-600 dark:border-blue-500 shadow-sm'
                    : 'bg-white text-slate-600 border-slate-200/80 hover:border-blue-300 hover:bg-blue-50/40 dark:bg-slate-900 dark:text-slate-300 dark:border-slate-800 dark:hover:border-slate-700'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${m.status === 'working' ? 'animate-pulse' : ''}`}
                  style={{
                    backgroundColor:
                      m.status === 'working' ? '#f59e0b' : m.mode === 'roam' ? '#10b981' : '#3b82f6',
                  }}
                />
                {m.name.split(' ')[0]}
              </button>
            );
          })}
        </div>
      </div>

      {/* Chat Thread */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto p-4 space-y-3.5 bg-slate-50/70 dark:bg-slate-950/60"
      >
        {messages.length === 0 && (
          <div className="h-full flex flex-col items-center justify-center text-center px-3 py-6 space-y-4 animate-fade-in">
            <div className="relative">
              <div className="w-14 h-14 rounded-3xl bg-gradient-to-br from-blue-600 via-indigo-600 to-sky-400 text-white flex items-center justify-center shadow-glow">
                <Sparkles className="w-6 h-6" />
              </div>
              <div className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center shadow-sm">
                <Bot className="w-3.5 h-3.5 text-blue-600" />
              </div>
            </div>
            <div className="space-y-1">
              <div className="font-display text-base font-bold text-slate-900 dark:text-white">
                Hi! I&apos;m {employee?.name?.split(' ')[0]}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed max-w-[280px]">
                Send English or Hinglish commands. Inspect, edit, run projects, or say{' '}
                <span className="font-mono text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 px-1.5 py-0.5 rounded-md">
                  priya seat par jao
                </span>
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2 w-full max-w-[310px] pt-1">
              {QUICK_PROMPTS.map(({ label, prompt, icon: Icon }) => (
                <button
                  key={prompt}
                  disabled={sending}
                  onClick={() => handleSend(prompt)}
                  className="group flex items-center gap-2 p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:border-blue-400 dark:hover:border-blue-600 hover:shadow-soft text-left transition active:scale-[0.98]"
                >
                  <span className="w-7 h-7 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0 group-hover:bg-blue-600 group-hover:text-white transition">
                    <Icon className="w-3.5 h-3.5" />
                  </span>
                  <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 leading-tight">
                    {label}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m) => {
          const isUser = m.sender === 'user';
          return (
            <div key={m.id} className={`flex flex-col ${isUser ? 'items-end' : 'items-start'} animate-slide-up`}>
              <div
                className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed ${
                  isUser
                    ? 'bg-gradient-to-br from-blue-600 to-indigo-600 text-white rounded-br-md shadow-glow'
                    : 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border border-slate-200/80 dark:border-slate-800 rounded-bl-md shadow-soft'
                }`}
              >
                {renderFormattedText(m.text)}

                {!isUser && m.toolTrace && m.toolTrace.length > 0 && (
                  <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap gap-1">
                    {m.toolTrace.map((t, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50/80 dark:bg-blue-950/50 border border-blue-100 dark:border-blue-900/60 text-[10px] font-mono font-medium text-blue-700 dark:text-blue-300"
                      >
                        <Wrench className="w-2.5 h-2.5" />
                        {t.tool}
                      </span>
                    ))}
                  </div>
                )}

                {!isUser &&
                  m.confirmations?.map((card, cIdx) => {
                    const cardKey = `${m.id}-${cIdx}`;
                    const state = confirmedCards[cardKey];
                    return (
                      <div
                        key={cardKey}
                        className="mt-2.5 p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/70 space-y-2"
                      >
                        <div className="flex items-center gap-1.5 text-xs font-bold text-red-700 dark:text-red-300">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          Confirm Project Deletion
                        </div>
                        <div className="text-[11px] font-mono text-red-600 dark:text-red-300/90">
                          {card.projects.map((p) => p.name).join(', ')}
                        </div>
                        {state === 'deleted' ? (
                          <div className="flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Deleted safely
                          </div>
                        ) : state === 'cancelled' ? (
                          <div className="text-[11px] text-slate-500">Cancelled</div>
                        ) : (
                          <div className="flex gap-2">
                            <button
                              disabled={deletingKey === cardKey}
                              onClick={() => handleConfirmDeleteProjects(cardKey, card.projects)}
                              className="px-3 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[11px] font-semibold disabled:opacity-50 flex items-center gap-1 shadow-sm"
                            >
                              {deletingKey === cardKey && <Loader2 className="w-3 h-3 animate-spin" />}
                              Delete
                            </button>
                            <button
                              disabled={deletingKey === cardKey}
                              onClick={() => setConfirmedCards((prev) => ({ ...prev, [cardKey]: 'cancelled' }))}
                              className="px-3 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-semibold"
                            >
                              Cancel
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
              </div>
              <div className="mt-1 px-1 text-[10px] font-medium text-slate-400 tabular-nums">
                {new Date(m.ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                {!isUser && m.model ? ` · ${m.model}` : ''}
              </div>
            </div>
          );
        })}

        {sending && (
          <div className="flex items-start animate-fade-in">
            <div className="px-4 py-2.5 rounded-2xl rounded-bl-md bg-white dark:bg-slate-900 border border-blue-200/80 dark:border-blue-900/60 shadow-soft flex items-center gap-2 text-xs font-semibold text-blue-600 dark:text-blue-400">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>working...</span>
              <span className="flex items-center gap-0.5">
                <span className="typing-dot w-1.5 h-1.5 rounded-full bg-blue-500" />
                <span className="typing-dot w-1.5 h-1.5 rounded-full bg-sky-500" />
                <span className="typing-dot w-1.5 h-1.5 rounded-full bg-indigo-500" />
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Quick Prompts + Composer */}
      <div className="p-3.5 border-t border-slate-200/70 dark:border-slate-800/70 space-y-2.5 bg-white dark:bg-slate-950">
        {messages.length > 0 && (
          <div className="flex gap-1.5 overflow-x-auto pb-0.5">
            {QUICK_PROMPTS.map(({ label, prompt }) => (
              <button
                key={prompt}
                disabled={sending}
                onClick={() => handleSend(prompt)}
                className="px-2.5 py-1 rounded-full bg-slate-100 hover:bg-blue-50 hover:text-blue-600 dark:bg-slate-900 dark:hover:bg-blue-950/60 dark:hover:text-blue-300 border border-transparent hover:border-blue-200 dark:hover:border-blue-800 text-[11px] font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap transition disabled:opacity-50"
              >
                {label}
              </button>
            ))}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="flex items-center gap-2"
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={sending}
            placeholder={`Ask ${employee?.name?.split(' ')[0] || 'agent'} (EN / Hinglish)...`}
            className="flex-1 px-4 py-2.5 rounded-2xl bg-slate-100/90 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:bg-white dark:focus:bg-slate-800 focus:border-blue-500/70 focus:ring-4 focus:ring-blue-500/10 transition disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            aria-label="Send message"
            className="w-10 h-10 shrink-0 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white shadow-glow flex items-center justify-center transition active:scale-95 disabled:opacity-45 disabled:shadow-none"
          >
            {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          </button>
        </form>
      </div>
    </aside>
  );
}
