import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  GitBranch,
  GitCommit,
  ArrowDownToLine,
  ArrowUpFromLine,
  FolderOpen,
  Trash2,
  Play,
  Square,
  Terminal,
  Package,
  FileCode2,
  Folder,
  FolderClosed,
  ExternalLink,
  Loader2,
  Download,
  Save,
  Diff,
} from 'lucide-react';
import { api } from '../api/client.js';
import { useOffice } from '../context/OfficeContext.jsx';
import { Modal } from '../components/Modal.jsx';
import { GitStudioPanel } from '../components/GitStudioPanel.jsx';

function FileTreeNode({ node, onSelectFile, selectedPath, depth = 0 }) {
  const [open, setOpen] = useState(depth < 1);
  if (node.type === 'dir') {
    return (
      <div>
        <button
          onClick={() => setOpen((o) => !o)}
          style={{ paddingLeft: `${8 + depth * 14}px` }}
          className="w-full flex items-center gap-1.5 py-1.5 pr-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/80 rounded-lg text-left transition"
        >
          {open ? (
            <Folder className="w-3.5 h-3.5 text-amber-500 shrink-0" />
          ) : (
            <FolderClosed className="w-3.5 h-3.5 text-amber-500 shrink-0" />
          )}
          <span className="truncate">{node.name}</span>
        </button>
        {open &&
          node.children?.map((child) => (
            <FileTreeNode
              key={child.path}
              node={child}
              onSelectFile={onSelectFile}
              selectedPath={selectedPath}
              depth={depth + 1}
            />
          ))}
      </div>
    );
  }
  return (
    <button
      onClick={() => onSelectFile(node.path)}
      style={{ paddingLeft: `${12 + depth * 14}px` }}
      className={`w-full flex items-center gap-1.5 py-1.5 pr-2 text-xs rounded-lg text-left transition ${
        selectedPath === node.path
          ? 'bg-blue-600 text-white font-semibold shadow-sm'
          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80'
      }`}
    >
      <FileCode2 className={`w-3.5 h-3.5 shrink-0 ${selectedPath === node.path ? 'text-blue-100' : 'text-slate-400'}`} />
      <span className="truncate">{node.name}</span>
    </button>
  );
}

function SyntaxDiff({ diffText }) {
  if (!diffText) {
    return (
      <div className="p-8 text-center text-xs text-slate-400 bg-slate-50 dark:bg-slate-950/60 rounded-xl border border-dashed border-slate-200 dark:border-slate-800">
        Clean working tree — no unstaged or staged Git diff changes.
      </div>
    );
  }
  return (
    <pre className="p-4 text-[12px] font-mono overflow-x-auto leading-relaxed bg-slate-950 text-slate-200 rounded-xl border border-slate-800">
      {diffText.split('\n').map((line, i) => {
        let cls = 'text-slate-300 px-2 block';
        if (line.startsWith('+') && !line.startsWith('+++')) cls = 'bg-emerald-950/80 text-emerald-300 px-2 block';
        else if (line.startsWith('-') && !line.startsWith('---')) cls = 'bg-red-950/80 text-red-300 px-2 block';
        else if (line.startsWith('@@')) cls = 'text-sky-400 px-2 block bg-sky-950/30';
        else if (line.startsWith('diff --git')) cls = 'text-amber-300 font-bold px-2 block mt-2 pt-2 border-t border-slate-800 first:mt-0 first:border-0';
        return (
          <span key={i} className={cls}>
            {line || ' '}
          </span>
        );
      })}
    </pre>
  );
}

export function ProjectDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { lastWsEvent, showToast } = useOffice();

  const [tab, setTab] = useState('changes');
  const [project, setProject] = useState(null);
  const [activeBranch, setActiveBranch] = useState('');
  const [startCommand, setStartCommand] = useState('');
  const [runtime, setRuntime] = useState({ status: 'stopped', logs: [], urls: [] });
  const [diffData, setDiffData] = useState({ git: { isGit: false, diff: '', status: [] }, changes: [] });
  const [pkgData, setPkgData] = useState({ ecosystem: 'none', packages: [], summary: { total: 0, installed: 0, missing: 0, outdated: 0 } });
  const [fileTree, setFileTree] = useState([]);
  const [selectedFile, setSelectedFile] = useState('');
  const [fileContent, setFileContent] = useState('');
  const [savingFile, setSavingFile] = useState(false);

  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState(null);

  const [commitOpen, setCommitOpen] = useState(false);
  const [commitMsg, setCommitMsg] = useState('');
  const [pushOpen, setPushOpen] = useState(false);
  const [installAllOpen, setInstallAllOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const logBoxRef = useRef(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const detail = await api.getProject(id);
      setProject(detail.project);
      setRuntime(detail.runtime || { status: 'stopped', logs: [], urls: [] });
      setStartCommand(detail.startCommand || '');
      const [d, p, f] = await Promise.all([api.getDiff(id), api.getPackages(id), api.getFiles(id)]);
      setDiffData(d);
      setPkgData(p);
      setFileTree(f.tree || []);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [id, showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!lastWsEvent || !project) return;
    if (lastWsEvent.type === 'project_log' && lastWsEvent.payload?.projectId === project.id) {
      setRuntime((prev) => ({
        ...prev,
        logs: [...prev.logs, lastWsEvent.payload.entry].slice(-500),
        urls: lastWsEvent.payload.urls || prev.urls,
      }));
    } else if (lastWsEvent.type === 'project_status' && lastWsEvent.payload?.projectId === project.id) {
      setRuntime((prev) => ({
        ...prev,
        status: lastWsEvent.payload.status,
        urls: lastWsEvent.payload.urls || prev.urls,
      }));
    } else if (lastWsEvent.type === 'changes_updated' && lastWsEvent.payload?.projectId === project.id) {
      setDiffData((prev) => ({
        ...prev,
        changes: [lastWsEvent.payload.entry, ...(prev.changes || [])],
      }));
    }
  }, [lastWsEvent, project]);

  useEffect(() => {
    logBoxRef.current?.scrollTo({ top: logBoxRef.current.scrollHeight });
  }, [runtime.logs]);

  const handleRun = async () => {
    setBusyAction('run');
    try {
      const rt = await api.runProject(id);
      setRuntime(rt);
      setTab('console');
      showToast('Project started!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleStop = async () => {
    setBusyAction('stop');
    try {
      const rt = await api.stopProject(id);
      setRuntime(rt);
      showToast('Project stopped', 'info');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleGitPull = async () => {
    setBusyAction('pull');
    try {
      const res = await api.gitPull(id);
      showToast(res.output.slice(0, 80), 'success');
      await loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleGitCommit = async (e) => {
    e.preventDefault();
    setBusyAction('commit');
    try {
      const res = await api.gitCommit(id, commitMsg);
      setCommitOpen(false);
      setCommitMsg('');
      showToast(res.output.slice(0, 80), 'success');
      const d = await api.getDiff(id);
      setDiffData(d);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleGitPush = async () => {
    setBusyAction('push');
    try {
      const res = await api.gitPush(id);
      setPushOpen(false);
      showToast(res.output.slice(0, 80), 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleInstallPkg = async (pkgs = []) => {
    const key = pkgs.length === 1 ? `pkg-${pkgs[0]}` : 'pkg-all';
    setBusyAction(key);
    try {
      const res = await api.installPackages(id, pkgs);
      setPkgData(res.packages);
      setInstallAllOpen(false);
      showToast('Packages installed!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleSelectFile = async (relPath) => {
    setSelectedFile(relPath);
    try {
      const res = await api.readFile(id, relPath);
      setFileContent(res.content || '');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleSaveFile = async () => {
    if (!selectedFile) return;
    setSavingFile(true);
    try {
      await api.writeFile(id, selectedFile, fileContent);
      showToast(`Saved ${selectedFile}`, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSavingFile(false);
    }
  };

  const handleDelete = async () => {
    setBusyAction('delete');
    try {
      await api.deleteProject(id);
      showToast('Project deleted', 'success');
      navigate('/projects');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusyAction(null);
    }
  };

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center text-sm text-slate-500 gap-2 st-page-bg">
        <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
        Loading project workspace...
      </div>
    );
  }

  if (!project) {
    return (
      <div className="h-full flex flex-col items-center justify-center gap-3 st-page-bg">
        <div className="text-base font-bold">Project not found</div>
        <button onClick={() => navigate('/projects')} className="st-btn-primary">
          Back to Projects
        </button>
      </div>
    );
  }

  const isRunning = runtime.status === 'running';

  return (
    <div className="h-full flex flex-col overflow-hidden st-page-bg">
      {/* Top Workspace Header */}
      <div className="px-6 py-4 bg-white/90 dark:bg-slate-950/90 backdrop-blur-xl border-b border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={() => navigate('/projects')}
            className="p-2 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 transition shadow-sm"
            aria-label="Back to Projects"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white truncate">
                {project.name}
              </h1>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                {project.vcs}
              </span>
              {activeBranch && (
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-orange-50 dark:bg-orange-950/60 text-orange-700 dark:text-orange-300 border border-orange-200/70 dark:border-orange-800/60 flex items-center gap-1">
                  <GitBranch className="w-3 h-3" />
                  {activeBranch}
                </span>
              )}
              {isRunning && (
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300 flex items-center gap-1.5 border border-emerald-200/60 dark:border-emerald-800/60">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  LIVE
                </span>
              )}
            </div>
            <div className="text-[11px] font-mono text-slate-400 truncate mt-0.5">{project.path}</div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {project.vcs === 'git' && (
            <>
              <button onClick={handleGitPull} disabled={busyAction !== null} className="st-btn-secondary">
                {busyAction === 'pull' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ArrowDownToLine className="w-3.5 h-3.5" />}
                Pull
              </button>
              <button onClick={() => setCommitOpen(true)} disabled={busyAction !== null} className="st-btn-secondary">
                <GitCommit className="w-3.5 h-3.5" />
                Commit
              </button>
              <button onClick={() => setPushOpen(true)} disabled={busyAction !== null} className="st-btn-secondary">
                <ArrowUpFromLine className="w-3.5 h-3.5" />
                Push
              </button>
            </>
          )}
          <button onClick={() => api.openFolder(id)} className="st-btn-secondary">
            <FolderOpen className="w-3.5 h-3.5" />
            Open Folder
          </button>
          <button
            onClick={() => setDeleteOpen(true)}
            className="p-2 rounded-xl border border-red-200/80 dark:border-red-900/60 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition"
            title="Delete Project"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* 4 Workspace Tabs */}
      <div className="px-6 py-2.5 bg-white/70 dark:bg-slate-950/60 border-b border-slate-200/70 dark:border-slate-800/80 flex items-center gap-1.5 overflow-x-auto">
        {[
          { key: 'changes', label: 'Git Studio', icon: GitBranch },
          { key: 'console', label: 'Console & Run', icon: Terminal },
          { key: 'packages', label: 'Packages', icon: Package },
          { key: 'files', label: 'Files', icon: FileCode2 },
        ].map(({ key, label, icon: Icon }) => {
          const active = tab === key;
          return (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition flex items-center gap-1.5 whitespace-nowrap ${
                active
                  ? 'bg-blue-600 text-white shadow-glow'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-white dark:hover:bg-slate-900 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <div className="flex-1 min-h-0 overflow-y-auto p-6">
        {tab === 'changes' && (
          <GitStudioPanel
            projectId={id}
            aiChanges={diffData.changes || []}
            onBranchChanged={setActiveBranch}
          />
        )}

        {tab === 'console' && (
          <div className="h-full flex flex-col gap-4 max-w-6xl animate-fade-in">
            <div className="st-card flex flex-wrap items-center justify-between gap-3 p-4">
              <div>
                <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                  Auto-detected Start Command
                </div>
                <div className="text-sm font-mono font-semibold text-slate-900 dark:text-white mt-0.5">
                  {startCommand || 'No start command detected'}
                </div>
              </div>
              <div className="flex items-center gap-2">
                {!isRunning ? (
                  <button
                    onClick={handleRun}
                    disabled={busyAction !== null || !startCommand}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-b from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 text-white text-xs font-bold shadow-glow-emerald transition active:scale-95 disabled:opacity-50"
                  >
                    {busyAction === 'run' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
                    Run Project
                  </button>
                ) : (
                  <button
                    onClick={handleStop}
                    disabled={busyAction !== null}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold shadow-sm transition active:scale-95 disabled:opacity-50"
                  >
                    {busyAction === 'stop' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Square className="w-3.5 h-3.5" />}
                    Stop
                  </button>
                )}
                <button
                  onClick={async () => {
                    await api.clearLogs(id);
                    setRuntime((r) => ({ ...r, logs: [] }));
                  }}
                  className="st-btn-secondary"
                >
                  Clear
                </button>
              </div>
            </div>

            {runtime.urls?.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                {runtime.urls.map((url) => (
                  <a
                    key={url}
                    href={url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 text-xs font-mono font-semibold hover:bg-blue-100 dark:hover:bg-blue-900/50 transition"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    {url}
                    <ExternalLink className="w-3 h-3" />
                  </a>
                ))}
              </div>
            )}

            <div className="flex-1 min-h-[300px] rounded-2xl bg-[#070b14] border border-slate-800 shadow-elevated flex flex-col overflow-hidden">
              <div className="px-4 py-2.5 bg-slate-900/90 border-b border-slate-800 flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-red-500/90" />
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-400/90" />
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/90" />
                  <span className="ml-2 text-[11px] font-mono text-slate-400">
                    {project.name} — live console
                  </span>
                </div>
                <span className="text-[10px] font-mono text-slate-500">
                  {runtime.logs?.length || 0} lines
                </span>
              </div>
              <div ref={logBoxRef} className="flex-1 p-4 font-mono text-xs overflow-y-auto space-y-1">
                {runtime.logs?.length ? (
                  runtime.logs.map((entry, idx) => (
                    <div key={idx} className="leading-relaxed whitespace-pre-wrap break-all">
                      <span className="text-slate-600 mr-2.5 select-none">
                        {new Date(entry.ts).toLocaleTimeString([], { hour12: false })}
                      </span>
                      <span
                        className={
                          entry.line.includes('[error]')
                            ? 'text-red-400'
                            : entry.line.includes('[soft-tech]') || entry.line.includes('[preview]')
                            ? 'text-sky-400'
                            : 'text-slate-200'
                        }
                      >
                        {entry.line}
                      </span>
                    </div>
                  ))
                ) : (
                  <div className="text-slate-500">
                    Click &quot;Run Project&quot; to stream live console output via WebSocket...
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {tab === 'packages' && (
          <div className="max-w-6xl space-y-4 animate-fade-in">
            <div className="st-card p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-sm font-bold text-slate-900 dark:text-white">
                  Ecosystem:{' '}
                  <span className="uppercase text-blue-600 dark:text-blue-400">{pkgData.ecosystem}</span>
                </span>
                <div className="flex gap-1.5 text-[11px] font-semibold">
                  <span className="px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
                    {pkgData.summary?.installed || 0} installed
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-red-50 dark:bg-red-950/60 text-red-700 dark:text-red-300">
                    {pkgData.summary?.missing || 0} missing
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300">
                    {pkgData.summary?.outdated || 0} outdated
                  </span>
                </div>
              </div>
              {pkgData.packages?.length > 0 && (
                <button
                  onClick={() => setInstallAllOpen(true)}
                  disabled={busyAction !== null}
                  className="st-btn-primary"
                >
                  {busyAction === 'pkg-all' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                  Install All
                </button>
              )}
            </div>

            <div className="st-card overflow-hidden">
              {pkgData.packages?.length === 0 ? (
                <div className="p-12 text-center text-xs text-slate-400">
                  No package manifest (`package.json`, `requirements.txt`, `pubspec.yaml`, etc.) found in this project.
                </div>
              ) : (
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50/90 dark:bg-slate-800/40 border-b border-slate-200/80 dark:border-slate-800 text-[10px] font-bold uppercase tracking-widest text-slate-500">
                      <th className="px-5 py-3">Package</th>
                      <th className="px-4 py-3">Required</th>
                      <th className="px-4 py-3">Installed</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-5 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {pkgData.packages.map((pkg) => (
                      <tr key={pkg.name} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition">
                        <td className="px-5 py-3 font-mono font-semibold text-slate-900 dark:text-white">{pkg.name}</td>
                        <td className="px-4 py-3 font-mono text-slate-500">{pkg.version}</td>
                        <td className="px-4 py-3 font-mono text-slate-500">{pkg.installedVersion || '—'}</td>
                        <td className="px-4 py-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                              pkg.status === 'installed'
                                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                                : pkg.status === 'outdated'
                                ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                                : 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300'
                            }`}
                          >
                            {pkg.status}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-right">
                          <button
                            disabled={busyAction !== null}
                            onClick={() => handleInstallPkg([pkg.name])}
                            className="st-btn-secondary py-1 px-2.5 text-[11px]"
                          >
                            {busyAction === `pkg-${pkg.name}` && <Loader2 className="w-3 h-3 animate-spin" />}
                            Install
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}

        {tab === 'files' && (
          <div className="h-full min-h-[400px] max-w-6xl grid grid-cols-1 md:grid-cols-3 gap-4 animate-fade-in">
            <div className="st-card p-3 overflow-y-auto">
              <div className="text-[10px] font-bold uppercase tracking-widest text-slate-400 px-2 pb-2">
                Project Files
              </div>
              {fileTree.map((node) => (
                <FileTreeNode
                  key={node.path}
                  node={node}
                  onSelectFile={handleSelectFile}
                  selectedPath={selectedFile}
                />
              ))}
            </div>
            <div className="md:col-span-2 rounded-2xl bg-[#070b14] border border-slate-800 shadow-elevated flex flex-col overflow-hidden">
              <div className="px-4 py-2.5 bg-slate-900/90 border-b border-slate-800 flex items-center justify-between gap-2">
                <span className="font-mono text-xs text-slate-300 truncate">
                  {selectedFile || 'Select a file to view or edit'}
                </span>
                {selectedFile && (
                  <button onClick={handleSaveFile} disabled={savingFile} className="st-btn-primary py-1.5 px-3 text-[11px]">
                    {savingFile ? <Loader2 className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />}
                    Save File
                  </button>
                )}
              </div>
              <textarea
                value={fileContent}
                onChange={(e) => setFileContent(e.target.value)}
                disabled={!selectedFile}
                placeholder="File contents will appear here..."
                className="flex-1 w-full p-4 font-mono text-xs bg-[#070b14] text-slate-100 focus:outline-none resize-none leading-relaxed disabled:opacity-50"
              />
            </div>
          </div>
        )}
      </div>

      {/* Commit Modal */}
      <Modal open={commitOpen} onClose={() => setCommitOpen(false)} title="Git Commit" subtitle="Stages all changes and commits them locally.">
        <form onSubmit={handleGitCommit} className="space-y-4">
          <input
            required
            autoFocus
            value={commitMsg}
            onChange={(e) => setCommitMsg(e.target.value)}
            placeholder="Commit message..."
            className="st-input"
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCommitOpen(false)} className="st-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={busyAction === 'commit'} className="st-btn-primary">
              {busyAction === 'commit' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Commit
            </button>
          </div>
        </form>
      </Modal>

      {/* Push Confirmation Modal */}
      <Modal open={pushOpen} onClose={() => setPushOpen(false)} title="Confirm Git Push" width="max-w-sm">
        <div className="space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Push local commits for <strong>{project.name}</strong> to remote?
          </p>
          <div className="flex justify-end gap-2">
            <button autoFocus onClick={() => setPushOpen(false)} className="st-btn-secondary">
              Cancel
            </button>
            <button onClick={handleGitPush} disabled={busyAction === 'push'} className="st-btn-primary">
              {busyAction === 'push' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Push Now
            </button>
          </div>
        </div>
      </Modal>

      {/* Install All Confirmation Modal */}
      <Modal open={installAllOpen} onClose={() => setInstallAllOpen(false)} title="Install All Packages" width="max-w-sm">
        <div className="space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Run full dependency install for <strong>{project.name}</strong> ({pkgData.ecosystem})?
          </p>
          <div className="flex justify-end gap-2">
            <button autoFocus onClick={() => setInstallAllOpen(false)} className="st-btn-secondary">
              Cancel
            </button>
            <button onClick={() => handleInstallPkg([])} disabled={busyAction === 'pkg-all'} className="st-btn-primary">
              {busyAction === 'pkg-all' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Install All
            </button>
          </div>
        </div>
      </Modal>

      {/* Delete Project Confirmation Modal */}
      <Modal open={deleteOpen} onClose={() => setDeleteOpen(false)} title="Delete Project" width="max-w-sm">
        <div className="space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Permanently delete <strong>{project.name}</strong>?
          </p>
          <div className="flex justify-end gap-2">
            <button autoFocus onClick={() => setDeleteOpen(false)} className="st-btn-secondary">
              Cancel
            </button>
            <button
              onClick={handleDelete}
              disabled={busyAction === 'delete'}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold"
            >
              {busyAction === 'delete' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Delete
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
