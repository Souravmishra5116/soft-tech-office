import React, { useCallback, useEffect, useState } from 'react';
import {
  GitBranch,
  GitCommit,
  GitMerge,
  ArrowDownToLine,
  ArrowUpFromLine,
  RefreshCw,
  Plus,
  Minus,
  RotateCcw,
  Trash2,
  Tag,
  Archive,
  Globe,
  Check,
  Copy,
  History,
  FileDiff,
  Loader2,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
} from 'lucide-react';
import { api } from '../api/client.js';
import { useOffice } from '../context/OfficeContext.jsx';
import { Modal } from './Modal.jsx';

function SyntaxDiffViewer({ diffText, title, subtitle }) {
  const lines = diffText ? diffText.split('\n') : [];
  const additions = lines.filter((l) => l.startsWith('+') && !l.startsWith('+++')).length;
  const deletions = lines.filter((l) => l.startsWith('-') && !l.startsWith('---')).length;

  return (
    <div className="rounded-2xl bg-[#070b14] border border-slate-800 overflow-hidden shadow-elevated flex flex-col">
      <div className="px-4 py-2.5 bg-slate-900/95 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="w-2.5 h-2.5 rounded-full bg-red-500/80" />
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/80" />
          </div>
          <span className="font-mono text-xs font-semibold text-slate-200 truncate">
            {title || 'Diff Viewer'}
          </span>
          {subtitle && (
            <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full bg-slate-800 text-slate-300">
              {subtitle}
            </span>
          )}
        </div>
        {diffText && (
          <div className="flex items-center gap-2 font-mono text-[11px] font-bold">
            <span className="text-emerald-400">+{additions}</span>
            <span className="text-red-400">-{deletions}</span>
          </div>
        )}
      </div>

      {!diffText ? (
        <div className="p-10 text-center text-xs text-slate-500">
          No diff lines to display. Working tree is clean or select a changed file / commit.
        </div>
      ) : (
        <pre className="p-3 text-[11.5px] font-mono overflow-x-auto overflow-y-auto max-h-[520px] leading-relaxed text-slate-200">
          {lines.map((line, i) => {
            let cls = 'text-slate-300 px-2.5 block';
            if (line.startsWith('+') && !line.startsWith('+++')) {
              cls = 'bg-emerald-950/75 text-emerald-300 px-2.5 block border-l-2 border-emerald-500';
            } else if (line.startsWith('-') && !line.startsWith('---')) {
              cls = 'bg-red-950/75 text-red-300 px-2.5 block border-l-2 border-red-500';
            } else if (line.startsWith('@@')) {
              cls = 'bg-sky-950/50 text-sky-300 px-2.5 py-0.5 block my-1 rounded';
            } else if (line.startsWith('diff --git')) {
              cls = 'text-amber-300 font-bold px-2.5 block mt-3 pt-2 border-t border-slate-800 first:mt-0 first:border-0';
            }
            return (
              <span key={i} className={cls}>
                {line || ' '}
              </span>
            );
          })}
        </pre>
      )}
    </div>
  );
}

function StatusBadge({ code }) {
  const map = {
    M: 'bg-amber-100 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300',
    A: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300',
    U: 'bg-sky-100 text-sky-700 dark:bg-sky-950/70 dark:text-sky-300',
    D: 'bg-red-100 text-red-700 dark:bg-red-950/70 dark:text-red-300',
    R: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300',
  };
  return (
    <span className={`w-5 h-5 rounded-md text-[10px] font-mono font-bold flex items-center justify-center shrink-0 ${map[code] || 'bg-slate-100 text-slate-600'}`}>
      {code}
    </span>
  );
}

export function GitStudioPanel({ projectId, aiChanges = [], onBranchChanged }) {
  const { showToast } = useOffice();
  const [subTab, setSubTab] = useState('changes'); // 'changes' | 'history' | 'branches' | 'stash'
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(null);

  // Changes & Commit state
  const [selectedFile, setSelectedFile] = useState(null); // { path, staged }
  const [selectedFileDiff, setSelectedFileDiff] = useState('');
  const [commitMsg, setCommitMsg] = useState('');
  const [commitDesc, setCommitDesc] = useState('');
  const [stageAllOnCommit, setStageAllOnCommit] = useState(true);
  const [discardTarget, setDiscardTarget] = useState(null);

  // History state
  const [selectedCommitHash, setSelectedCommitHash] = useState(null);
  const [commitDetail, setCommitDetail] = useState(null);
  const [loadingCommit, setLoadingCommit] = useState(false);
  const [copiedHash, setCopiedHash] = useState('');

  // Branch & Tag & Stash modals/inputs
  const [branchModalOpen, setBranchModalOpen] = useState(false);
  const [newBranchName, setNewBranchName] = useState('');
  const [pushConfirmOpen, setPushConfirmOpen] = useState(false);
  const [deleteBranchTarget, setDeleteBranchTarget] = useState(null);
  const [stashMsg, setStashMsg] = useState('');
  const [tagName, setTagName] = useState('');
  const [tagMsg, setTagMsg] = useState('');

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.getGitOverview(projectId);
      setOverview(data);
      onBranchChanged?.(data.branch);
      if (data.commits?.length && !selectedCommitHash) {
        setSelectedCommitHash(data.commits[0].hash);
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [projectId, showToast, onBranchChanged, selectedCommitHash]);

  useEffect(() => {
    loadOverview();
  }, [projectId]);

  useEffect(() => {
    if (!selectedCommitHash || !overview?.isGit) return;
    let cancelled = false;
    setLoadingCommit(true);
    api
      .getGitCommit(projectId, selectedCommitHash)
      .then((d) => {
        if (!cancelled) setCommitDetail(d);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoadingCommit(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedCommitHash, projectId, overview?.isGit]);

  const handleSelectChangedFile = async (file, staged) => {
    setSelectedFile({ path: file.path, staged });
    try {
      const res = await api.getGitFileDiff(projectId, file.path, staged);
      setSelectedFileDiff(res.diff || '');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const runAction = async (key, fn, successFallback = 'Done') => {
    setBusy(key);
    try {
      const res = await fn();
      showToast(res?.output?.slice(0, 90) || successFallback, 'success');
      await loadOverview();
      if (selectedFile) {
        const refreshed = await api.getGitFileDiff(projectId, selectedFile.path, selectedFile.staged).catch(() => null);
        setSelectedFileDiff(refreshed?.diff || '');
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(null);
    }
  };

  const handleCommit = async (e) => {
    e.preventDefault();
    if (!commitMsg.trim()) return;
    await runAction('commit', () =>
      api.gitCommit(projectId, commitMsg.trim(), {
        description: commitDesc.trim(),
        stageAll: stageAllOnCommit,
      })
    );
    setCommitMsg('');
    setCommitDesc('');
    setSelectedFile(null);
    setSelectedFileDiff('');
  };

  const handleCopyHash = (hash) => {
    navigator.clipboard?.writeText(hash);
    setCopiedHash(hash);
    setTimeout(() => setCopiedHash(''), 1500);
  };

  if (loading && !overview) {
    return (
      <div className="p-10 flex items-center justify-center gap-2 text-sm text-slate-500">
        <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
        Loading Git repository status...
      </div>
    );
  }

  if (!overview?.isGit) {
    return (
      <div className="max-w-xl mx-auto mt-8 st-card p-10 text-center space-y-4 animate-fade-in">
        <div className="w-16 h-16 mx-auto rounded-3xl bg-orange-50 dark:bg-orange-950/60 text-orange-500 flex items-center justify-center">
          <GitBranch className="w-8 h-8" />
        </div>
        <h2 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
          Not a Git Repository Yet
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
          Initialize Git on this project to unlock live diffs, staging, commit history, branches, stashes, tags, and sync tools.
        </p>
        <button
          disabled={busy !== null}
          onClick={() => runAction('init', () => api.gitInit(projectId), 'Git initialized!')}
          className="st-btn-primary px-5 py-2.5"
        >
          {busy === 'init' ? <Loader2 className="w-4 h-4 animate-spin" /> : <GitBranch className="w-4 h-4" />}
          Initialize Git Repository
        </button>
      </div>
    );
  }

  const localBranches = (overview.branches || []).filter((b) => !b.isRemote);
  const remoteBranches = (overview.branches || []).filter((b) => b.isRemote);
  const totalChanges = (overview.staged?.length || 0) + (overview.unstaged?.length || 0);
  const webRemoteUrl = overview.remote?.startsWith('https://')
    ? overview.remote.replace(/\.git$/, '')
    : overview.remote?.startsWith('git@github.com:')
    ? `https://github.com/${overview.remote.replace('git@github.com:', '').replace(/\.git$/, '')}`
    : '';

  return (
    <div className="max-w-7xl space-y-5 animate-fade-in">
      {/* Top Git Sync Command Bar */}
      <div className="st-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5">
            <GitBranch className="w-4 h-4 text-orange-500" />
            <select
              value={overview.branch}
              disabled={busy !== null}
              onChange={(e) => runAction('checkout', () => api.gitCheckout(projectId, e.target.value))}
              className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            >
              {localBranches.map((b) => (
                <option key={b.name} value={b.name}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>

          <button onClick={() => setBranchModalOpen(true)} className="st-btn-secondary py-1.5 px-2.5 text-[11px]">
            <Plus className="w-3.5 h-3.5" />
            New Branch
          </button>

          {overview.ahead > 0 && (
            <span className="px-2.5 py-1 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200/70 dark:border-blue-800/60 text-[11px] font-bold">
              ↑ {overview.ahead} ahead
            </span>
          )}
          {overview.behind > 0 && (
            <span className="px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200/70 dark:border-amber-800/60 text-[11px] font-bold">
              ↓ {overview.behind} behind
            </span>
          )}
          {totalChanges === 0 ? (
            <span className="px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800/60 text-[11px] font-bold flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3" />
              Clean
            </span>
          ) : (
            <span className="px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200/60 dark:border-amber-800/60 text-[11px] font-bold">
              {totalChanges} changed
            </span>
          )}

          {webRemoteUrl && (
            <a
              href={webRemoteUrl}
              target="_blank"
              rel="noreferrer"
              className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-blue-600 text-[11px] font-medium transition"
            >
              <Globe className="w-3 h-3" />
              origin
              <ExternalLink className="w-2.5 h-2.5" />
            </a>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            disabled={busy !== null}
            onClick={() => runAction('fetch', () => api.gitFetch(projectId), 'Fetched latest refs')}
            className="st-btn-secondary py-1.5 px-3"
          >
            {busy === 'fetch' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
            Fetch
          </button>
          <button
            disabled={busy !== null}
            onClick={() => runAction('pull', () => api.gitPull(projectId))}
            className="st-btn-secondary py-1.5 px-3"
          >
            {busy === 'pull' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ArrowDownToLine className="w-3.5 h-3.5" />}
            Pull
          </button>
          <button
            disabled={busy !== null}
            onClick={() => setPushConfirmOpen(true)}
            className="st-btn-primary py-1.5 px-3.5"
          >
            {busy === 'push' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ArrowUpFromLine className="w-3.5 h-3.5" />}
            Push
          </button>
        </div>
      </div>

      {/* 4 Git KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'Active Branch', value: overview.branch, sub: `${localBranches.length} local · ${remoteBranches.length} remote`, icon: GitBranch, color: 'text-orange-600 dark:text-orange-400', bg: 'bg-orange-50 dark:bg-orange-950/60' },
          { label: 'Working Changes', value: String(totalChanges), sub: `${overview.staged?.length || 0} staged · ${overview.unstaged?.length || 0} unstaged`, icon: FileDiff, color: 'text-blue-600 dark:text-blue-400', bg: 'bg-blue-50 dark:bg-blue-950/60' },
          { label: 'Commits Loaded', value: String(overview.commits?.length || 0), sub: overview.commits?.[0] ? `Latest ${overview.commits[0].relativeDate}` : 'No commits yet', icon: History, color: 'text-indigo-600 dark:text-indigo-400', bg: 'bg-indigo-50 dark:bg-indigo-950/60' },
          { label: 'Stashes & Tags', value: `${overview.stashes?.length || 0} / ${overview.tags?.length || 0}`, sub: `${overview.remotes?.length || 0} remote(s)`, icon: Tag, color: 'text-emerald-600 dark:text-emerald-400', bg: 'bg-emerald-50 dark:bg-emerald-950/60' },
        ].map(({ label, value, sub, icon: Icon, color, bg }) => (
          <div key={label} className="st-card p-3.5 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">{label}</div>
              <div className="text-lg font-display font-extrabold text-slate-900 dark:text-white truncate mt-0.5 tabular-nums">
                {value}
              </div>
              <div className="text-[10px] text-slate-400 truncate mt-0.5">{sub}</div>
            </div>
            <div className={`w-9 h-9 rounded-xl ${bg} ${color} flex items-center justify-center shrink-0`}>
              <Icon className="w-4 h-4" />
            </div>
          </div>
        ))}
      </div>

      {/* Sub-Navigation Pills */}
      <div className="inline-flex p-1 rounded-2xl bg-white/90 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm flex-wrap gap-0.5">
        {[
          { key: 'changes', label: 'Changes & Diff', count: totalChanges, icon: FileDiff },
          { key: 'history', label: 'Commit History', count: overview.commits?.length || 0, icon: History },
          { key: 'branches', label: 'Branches', count: overview.branches?.length || 0, icon: GitBranch },
          { key: 'stash', label: 'Stashes, Tags & Remotes', count: (overview.stashes?.length || 0) + (overview.tags?.length || 0), icon: Archive },
        ].map(({ key, label, count, icon: Icon }) => {
          const active = subTab === key;
          return (
            <button
              key={key}
              onClick={() => setSubTab(key)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition flex items-center gap-1.5 ${
                active
                  ? 'bg-slate-900 text-white dark:bg-blue-600 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
              <span className={`text-[10px] px-1.5 py-0.5 rounded-full tabular-nums ${active ? 'bg-white/20 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'}`}>
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* ==================== TAB: CHANGES & DIFF ==================== */}
      {subTab === 'changes' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left: Commit Box + Staged/Unstaged Lists */}
          <div className="lg:col-span-5 space-y-4">
            {/* Commit Composer */}
            <form onSubmit={handleCommit} className="st-card p-4 space-y-3">
              <div className="text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <GitCommit className="w-4 h-4 text-blue-500" />
                  Commit Changes
                </span>
                <label className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={stageAllOnCommit}
                    onChange={(e) => setStageAllOnCommit(e.target.checked)}
                    className="rounded"
                  />
                  Stage all
                </label>
              </div>
              <input
                required
                value={commitMsg}
                onChange={(e) => setCommitMsg(e.target.value)}
                placeholder="Commit summary (e.g. feat: add hero section)"
                className="st-input py-2 text-xs"
              />
              <textarea
                rows={2}
                value={commitDesc}
                onChange={(e) => setCommitDesc(e.target.value)}
                placeholder="Optional description..."
                className="st-input py-2 text-xs resize-none"
              />
              <div className="flex items-center gap-2">
                <button type="submit" disabled={busy !== null || !commitMsg.trim()} className="st-btn-primary flex-1 py-2">
                  {busy === 'commit' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <GitCommit className="w-3.5 h-3.5" />}
                  Commit to {overview.branch}
                </button>
                <button
                  type="button"
                  disabled={busy !== null || totalChanges === 0}
                  onClick={() => runAction('stash-quick', () => api.gitStashSave(projectId, commitMsg || 'WIP stash'))}
                  title="Stash current changes"
                  className="st-btn-secondary py-2 px-3"
                >
                  <Archive className="w-3.5 h-3.5" />
                </button>
              </div>
            </form>

            {/* Staged Changes */}
            <div className="st-card p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                  Staged Changes ({overview.staged?.length || 0})
                </span>
                {overview.staged?.length > 0 && (
                  <button
                    disabled={busy !== null}
                    onClick={() => runAction('unstage-all', () => api.gitUnstage(projectId, ['*']))}
                    className="text-[11px] font-semibold text-slate-500 hover:text-red-500 transition"
                  >
                    Unstage all
                  </button>
                )}
              </div>
              {overview.staged?.length ? (
                <div className="space-y-1 max-h-48 overflow-y-auto">
                  {overview.staged.map((f) => (
                    <div
                      key={`s-${f.path}`}
                      onClick={() => handleSelectChangedFile(f, true)}
                      className={`group flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl cursor-pointer transition ${
                        selectedFile?.path === f.path && selectedFile?.staged
                          ? 'bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <StatusBadge code={f.code} />
                        <span className="font-mono text-[11px] text-slate-800 dark:text-slate-200 truncate">{f.path}</span>
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          runAction(`unstage-${f.path}`, () => api.gitUnstage(projectId, [f.path]));
                        }}
                        title="Unstage file"
                        className="p-1 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-[11px] text-slate-400 py-1">No staged files.</div>
              )}
            </div>

            {/* Unstaged / Untracked Changes */}
            <div className="st-card p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                  Changes ({overview.unstaged?.length || 0})
                </span>
                {overview.unstaged?.length > 0 && (
                  <button
                    disabled={busy !== null}
                    onClick={() => runAction('stage-all', () => api.gitStage(projectId, ['*']))}
                    className="text-[11px] font-semibold text-blue-600 hover:underline"
                  >
                    Stage all
                  </button>
                )}
              </div>
              {overview.unstaged?.length ? (
                <div className="space-y-1 max-h-60 overflow-y-auto">
                  {overview.unstaged.map((f) => (
                    <div
                      key={`u-${f.path}`}
                      onClick={() => handleSelectChangedFile(f, false)}
                      className={`group flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl cursor-pointer transition ${
                        selectedFile?.path === f.path && !selectedFile?.staged
                          ? 'bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <StatusBadge code={f.code} />
                        <span className="font-mono text-[11px] text-slate-800 dark:text-slate-200 truncate">{f.path}</span>
                      </div>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setDiscardTarget(f);
                          }}
                          title="Discard changes"
                          className="p-1 rounded-lg hover:bg-red-100 dark:hover:bg-red-950/60 text-slate-400 hover:text-red-600"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            runAction(`stage-${f.path}`, () => api.gitStage(projectId, [f.path]));
                          }}
                          title="Stage file"
                          className="p-1 rounded-lg hover:bg-emerald-100 dark:hover:bg-emerald-950/60 text-slate-500 hover:text-emerald-600"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-[11px] text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5 py-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Working tree is completely clean!
                </div>
              )}
            </div>
          </div>

          {/* Right: Live Diff Viewer + AI Edits Log */}
          <div className="lg:col-span-7 space-y-4">
            <SyntaxDiffViewer
              diffText={selectedFile ? selectedFileDiff : overview.diff}
              title={selectedFile ? selectedFile.path : `All Changes (${overview.branch})`}
              subtitle={selectedFile ? (selectedFile.staged ? 'Staged' : 'Unstaged') : 'Combined'}
            />

            <div className="st-card p-4">
              <div className="text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5 mb-2.5">
                <Sparkles className="w-3.5 h-3.5 text-blue-500" />
                AI Agent File Edits Log ({aiChanges?.length || 0})
              </div>
              {aiChanges?.length ? (
                <div className="space-y-1.5">
                  {aiChanges.map((c) => (
                    <div key={c.id} className="flex items-center justify-between text-xs px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                      <div className="min-w-0">
                        <span className="font-mono font-semibold text-blue-600 dark:text-blue-400">{c.filePath}</span>
                        <span className="text-slate-500 ml-2">{c.summary}</span>
                      </div>
                      <span className="text-[11px] text-slate-400 shrink-0 ml-2">{c.author}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-[11px] text-slate-400">No AI agent edits recorded for this project yet.</div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB: COMMIT HISTORY ==================== */}
      {subTab === 'history' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 st-card p-4 max-h-[640px] overflow-y-auto space-y-1">
            {overview.commits?.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">No commits found in this repository.</div>
            ) : (
              overview.commits.map((c, idx) => {
                const active = selectedCommitHash === c.hash;
                const initials = (c.author || '?').split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase();
                return (
                  <button
                    key={c.hash}
                    onClick={() => setSelectedCommitHash(c.hash)}
                    className={`w-full text-left relative flex gap-3 p-3 rounded-xl transition ${
                      active
                        ? 'bg-blue-50/90 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 shadow-sm'
                        : 'border border-transparent hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    {/* Vertical timeline line */}
                    {idx < overview.commits.length - 1 && (
                      <span className="absolute left-[26px] top-11 bottom-0 w-px bg-slate-200 dark:bg-slate-700" />
                    )}
                    <div className="w-7 h-7 rounded-full bg-gradient-to-br from-blue-600 to-indigo-600 text-white text-[10px] font-bold flex items-center justify-center shrink-0 z-10 shadow-sm">
                      {initials}
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="text-xs font-bold text-slate-900 dark:text-white leading-snug line-clamp-2">
                        {c.message}
                      </div>
                      {c.refs?.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {c.refs.map((ref) => (
                            <span
                              key={ref}
                              className="px-1.5 py-0.5 rounded text-[9px] font-mono font-bold bg-orange-100 text-orange-700 dark:bg-orange-950/70 dark:text-orange-300"
                            >
                              {ref}
                            </span>
                          ))}
                        </div>
                      )}
                      <div className="flex items-center justify-between gap-2 text-[10px] text-slate-500">
                        <span className="truncate">{c.author} · {c.relativeDate}</span>
                        <span className="font-mono text-blue-600 dark:text-blue-400 shrink-0">{c.shortHash}</span>
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          <div className="lg:col-span-7 space-y-4">
            {loadingCommit ? (
              <div className="st-card p-10 flex items-center justify-center gap-2 text-xs text-slate-500">
                <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                Loading commit diff...
              </div>
            ) : commitDetail ? (
              <>
                <div className="st-card p-4 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="font-display font-bold text-sm text-slate-900 dark:text-white whitespace-pre-wrap">
                        {commitDetail.message}
                      </h3>
                      <div className="text-[11px] text-slate-500 mt-1">
                        <strong>{commitDetail.author}</strong> ({commitDetail.email}) · {commitDetail.relativeDate}
                      </div>
                    </div>
                    <button
                      onClick={() => handleCopyHash(commitDetail.hash)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 font-mono text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-blue-50 hover:text-blue-600 transition"
                    >
                      {copiedHash === commitDetail.hash ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                      {commitDetail.shortHash}
                    </button>
                  </div>

                  {commitDetail.files?.length > 0 && (
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap gap-1.5">
                      {commitDetail.files.map((f) => (
                        <span
                          key={f.path}
                          className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70 font-mono text-[10px]"
                        >
                          <span className="text-slate-700 dark:text-slate-200">{f.path}</span>
                          <span className="text-emerald-600 dark:text-emerald-400">+{f.additions}</span>
                          <span className="text-red-500">-{f.deletions}</span>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <SyntaxDiffViewer
                  diffText={commitDetail.diff}
                  title={`Commit ${commitDetail.shortHash}`}
                  subtitle={`${commitDetail.files?.length || 0} file(s)`}
                />
              </>
            ) : (
              <div className="st-card p-10 text-center text-xs text-slate-400">
                Select any commit on the left to inspect changed files and full diff.
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== TAB: BRANCHES ==================== */}
      {subTab === 'branches' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="st-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <GitBranch className="w-4 h-4 text-orange-500" />
                Local Branches ({localBranches.length})
              </h3>
              <button onClick={() => setBranchModalOpen(true)} className="st-btn-primary py-1.5 px-3 text-[11px]">
                <Plus className="w-3.5 h-3.5" />
                Create
              </button>
            </div>
            <div className="space-y-2">
              {localBranches.map((b) => (
                <div
                  key={b.name}
                  className={`p-3 rounded-xl border flex flex-wrap items-center justify-between gap-2 ${
                    b.current
                      ? 'bg-blue-50/70 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800'
                      : 'bg-slate-50/60 dark:bg-slate-800/40 border-slate-200/70 dark:border-slate-700/60'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-slate-900 dark:text-white">{b.name}</span>
                      {b.current && (
                        <span className="px-2 py-0.5 rounded-full text-[9px] font-bold uppercase bg-blue-600 text-white">
                          Current
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate mt-0.5">
                      <span className="font-mono text-slate-400">{b.shortHash}</span> · {b.lastCommit} ({b.relativeDate})
                    </div>
                  </div>
                  {!b.current && (
                    <div className="flex items-center gap-1.5">
                      <button
                        disabled={busy !== null}
                        onClick={() => runAction(`co-${b.name}`, () => api.gitCheckout(projectId, b.name))}
                        className="st-btn-secondary py-1 px-2.5 text-[11px]"
                      >
                        Switch
                      </button>
                      <button
                        disabled={busy !== null}
                        onClick={() => runAction(`merge-${b.name}`, () => api.gitMerge(projectId, b.name))}
                        title={`Merge ${b.name} into ${overview.branch}`}
                        className="st-btn-secondary py-1 px-2.5 text-[11px]"
                      >
                        <GitMerge className="w-3 h-3" />
                        Merge
                      </button>
                      <button
                        disabled={busy !== null}
                        onClick={() => setDeleteBranchTarget(b.name)}
                        title="Delete branch"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="st-card p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Globe className="w-4 h-4 text-sky-500" />
              Remote Tracking Branches ({remoteBranches.length})
            </h3>
            {remoteBranches.length === 0 ? (
              <div className="text-xs text-slate-400 py-6 text-center">No remote branches fetched.</div>
            ) : (
              <div className="space-y-2 max-h-[420px] overflow-y-auto">
                {remoteBranches.map((b) => (
                  <div
                    key={b.name}
                    className="p-3 rounded-xl bg-slate-50/60 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-700/60"
                  >
                    <div className="font-mono text-xs font-semibold text-slate-800 dark:text-slate-200">{b.name}</div>
                    <div className="text-[11px] text-slate-500 truncate mt-0.5">
                      <span className="font-mono text-slate-400">{b.shortHash}</span> · {b.lastCommit} ({b.relativeDate})
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== TAB: STASH, TAGS & REMOTES ==================== */}
      {subTab === 'stash' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Stashes */}
          <div className="st-card p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Archive className="w-4 h-4 text-indigo-500" />
              Stashes ({overview.stashes?.length || 0})
            </h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                runAction('stash-save', () => api.gitStashSave(projectId, stashMsg)).then(() => setStashMsg(''));
              }}
              className="flex gap-2"
            >
              <input
                value={stashMsg}
                onChange={(e) => setStashMsg(e.target.value)}
                placeholder="Stash message..."
                className="st-input py-1.5 text-xs"
              />
              <button disabled={busy !== null || totalChanges === 0} className="st-btn-primary py-1.5 px-3 shrink-0">
                Save
              </button>
            </form>
            {overview.stashes?.length ? (
              <div className="space-y-2">
                {overview.stashes.map((s) => (
                  <div key={s.ref} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] font-bold text-indigo-600 dark:text-indigo-400">{s.ref}</span>
                      <span className="text-[10px] text-slate-400">{s.relativeDate}</span>
                    </div>
                    <div className="text-xs text-slate-700 dark:text-slate-200">{s.message}</div>
                    <div className="flex gap-1.5">
                      <button
                        disabled={busy !== null}
                        onClick={() => runAction(`pop-${s.ref}`, () => api.gitStashPop(projectId, s.ref))}
                        className="st-btn-secondary py-1 px-2.5 text-[11px]"
                      >
                        Pop
                      </button>
                      <button
                        disabled={busy !== null}
                        onClick={() => runAction(`drop-${s.ref}`, () => api.gitStashDrop(projectId, s.ref))}
                        className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                      >
                        Drop
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-xs text-slate-400 py-4 text-center">No stashed changes.</div>
            )}
          </div>

          {/* Tags */}
          <div className="st-card p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Tag className="w-4 h-4 text-emerald-500" />
              Tags ({overview.tags?.length || 0})
            </h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!tagName.trim()) return;
                runAction('tag-create', () => api.gitCreateTag(projectId, tagName.trim(), tagMsg.trim())).then(() => {
                  setTagName('');
                  setTagMsg('');
                });
              }}
              className="space-y-2"
            >
              <input
                value={tagName}
                onChange={(e) => setTagName(e.target.value)}
                placeholder="v1.0.0"
                className="st-input py-1.5 text-xs font-mono"
              />
              <div className="flex gap-2">
                <input
                  value={tagMsg}
                  onChange={(e) => setTagMsg(e.target.value)}
                  placeholder="Optional tag note..."
                  className="st-input py-1.5 text-xs"
                />
                <button disabled={busy !== null || !tagName.trim()} className="st-btn-primary py-1.5 px-3 shrink-0">
                  Add
                </button>
              </div>
            </form>
            {overview.tags?.length ? (
              <div className="space-y-2 max-h-72 overflow-y-auto">
                {overview.tags.map((t) => (
                  <div key={t.name} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400">{t.name}</span>
                      <span className="font-mono text-[10px] text-slate-400">{t.shortHash}</span>
                    </div>
                    {t.subject && <div className="text-[11px] text-slate-500 mt-0.5 truncate">{t.subject}</div>}
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-xs text-slate-400 py-4 text-center">No tags created yet.</div>
            )}
          </div>

          {/* Remotes */}
          <div className="st-card p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Globe className="w-4 h-4 text-blue-500" />
              Remotes ({overview.remotes?.length || 0})
            </h3>
            {overview.remotes?.length ? (
              <div className="space-y-2">
                {overview.remotes.map((r) => (
                  <div key={r.name} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60 space-y-1.5">
                    <div className="font-mono text-xs font-bold text-slate-900 dark:text-white">{r.name}</div>
                    <div className="text-[10px] font-mono text-slate-500 break-all">
                      <span className="text-slate-400 uppercase font-sans font-bold mr-1">Fetch:</span>
                      {r.fetchUrl}
                    </div>
                    <div className="text-[10px] font-mono text-slate-500 break-all">
                      <span className="text-slate-400 uppercase font-sans font-bold mr-1">Push:</span>
                      {r.pushUrl}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-xs text-slate-400 py-4 text-center">No Git remotes configured.</div>
            )}
          </div>
        </div>
      )}

      {/* New Branch Modal */}
      <Modal open={branchModalOpen} onClose={() => setBranchModalOpen(false)} title="Create New Branch" subtitle={`Branching from ${overview.branch}`} width="max-w-sm">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!newBranchName.trim()) return;
            runAction('create-branch', () => api.gitCreateBranch(projectId, newBranchName.trim(), true)).then(() => {
              setBranchModalOpen(false);
              setNewBranchName('');
            });
          }}
          className="space-y-4"
        >
          <input
            required
            autoFocus
            value={newBranchName}
            onChange={(e) => setNewBranchName(e.target.value)}
            placeholder="feature/my-awesome-ui"
            className="st-input font-mono text-xs"
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setBranchModalOpen(false)} className="st-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={busy === 'create-branch'} className="st-btn-primary">
              {busy === 'create-branch' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Create & Switch
            </button>
          </div>
        </form>
      </Modal>

      {/* Push Confirm Modal */}
      <Modal open={pushConfirmOpen} onClose={() => setPushConfirmOpen(false)} title="Confirm Git Push" width="max-w-sm">
        <div className="space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Push commits on <strong>{overview.branch}</strong> to remote?
          </p>
          <div className="flex justify-end gap-2">
            <button autoFocus onClick={() => setPushConfirmOpen(false)} className="st-btn-secondary">
              Cancel
            </button>
            <button
              disabled={busy === 'push'}
              onClick={() => runAction('push', () => api.gitPush(projectId)).then(() => setPushConfirmOpen(false))}
              className="st-btn-primary"
            >
              {busy === 'push' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Push Now
            </button>
          </div>
        </div>
      </Modal>

      {/* Discard File Confirm Modal */}
      <Modal open={Boolean(discardTarget)} onClose={() => setDiscardTarget(null)} title="Discard File Changes?" width="max-w-sm">
        <div className="space-y-4">
          <div className="flex items-start gap-2 text-xs text-red-600 dark:text-red-400">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              {discardTarget?.untracked
                ? 'This will permanently delete the untracked file:'
                : 'This will revert all uncommitted changes in:'}
            </span>
          </div>
          <div className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 font-mono text-[11px] break-all">
            {discardTarget?.path}
          </div>
          <div className="flex justify-end gap-2">
            <button autoFocus onClick={() => setDiscardTarget(null)} className="st-btn-secondary">
              Cancel
            </button>
            <button
              onClick={() => {
                const t = discardTarget;
                setDiscardTarget(null);
                setSelectedFile(null);
                setSelectedFileDiff('');
                runAction('discard', () => api.gitDiscard(projectId, t.path, t.untracked));
              }}
              className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold"
            >
              Discard
            </button>
          </div>
        </div>
      </Modal>

      {/* Delete Branch Confirm Modal */}
      <Modal open={Boolean(deleteBranchTarget)} onClose={() => setDeleteBranchTarget(null)} title="Delete Branch" width="max-w-sm">
        <div className="space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Delete local branch <strong className="font-mono">{deleteBranchTarget}</strong>?
          </p>
          <div className="flex justify-end gap-2">
            <button autoFocus onClick={() => setDeleteBranchTarget(null)} className="st-btn-secondary">
              Cancel
            </button>
            <button
              onClick={() => {
                const b = deleteBranchTarget;
                setDeleteBranchTarget(null);
                runAction('del-branch', () => api.gitDeleteBranch(projectId, b, false));
              }}
              className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold"
            >
              Delete Branch
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
