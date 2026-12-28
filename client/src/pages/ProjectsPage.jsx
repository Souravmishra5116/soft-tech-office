import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FolderGit2,
  FolderOpen,
  Plus,
  GitBranch,
  Download,
  RefreshCw,
  Trash2,
  Play,
  ExternalLink,
  Loader2,
  HardDrive,
  Search,
  ChevronRight,
  Radio,
  Folder,
} from 'lucide-react';
import { api } from '../api/client.js';
import { useOffice } from '../context/OfficeContext.jsx';
import { Modal } from '../components/Modal.jsx';

export function ProjectsPage() {
  const navigate = useNavigate();
  const { setProjectsCount, setRunningCount, showToast } = useOffice();
  const [projects, setProjects] = useState([]);
  const [workspaceDir, setWorkspaceDir] = useState('');
  const [activeTab, setActiveTab] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  const [newOpen, setNewOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newTemplate, setNewTemplate] = useState('static');
  const [newGit, setNewGit] = useState(false);
  const [creating, setCreating] = useState(false);

  const [cloneOpen, setCloneOpen] = useState(false);
  const [cloneUrl, setCloneUrl] = useState('');
  const [cloneFolder, setCloneFolder] = useState('');
  const [cloning, setCloning] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadProjects = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.getProjects();
      setProjects(data.projects || []);
      setWorkspaceDir(data.workspaceDir || '');
      setProjectsCount((data.projects || []).length);
      setRunningCount((data.projects || []).filter((p) => p.running).length);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [setProjectsCount, setRunningCount, showToast]);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  const counts = useMemo(
    () => ({
      all: projects.length,
      git: projects.filter((p) => p.vcs === 'git').length,
      local: projects.filter((p) => p.vcs === 'local').length,
      svn: projects.filter((p) => p.vcs === 'svn').length,
      running: projects.filter((p) => p.running).length,
    }),
    [projects]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter((p) => {
      if (activeTab !== 'all' && p.vcs !== activeTab) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.stack || []).some((s) => s.toLowerCase().includes(q)) ||
        (p.git?.branch || '').toLowerCase().includes(q)
      );
    });
  }, [projects, activeTab, search]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!newName.trim() || creating) return;
    setCreating(true);
    try {
      await api.createProject({ name: newName.trim(), template: newTemplate, initGit: newGit });
      setNewOpen(false);
      setNewName('');
      showToast('Project created successfully!', 'success');
      await loadProjects();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setCreating(false);
    }
  };

  const handleClone = async (e) => {
    e.preventDefault();
    if (!cloneUrl.trim() || cloning) return;
    setCloning(true);
    try {
      await api.cloneProject({ url: cloneUrl.trim(), folderName: cloneFolder.trim() });
      setCloneOpen(false);
      setCloneUrl('');
      setCloneFolder('');
      showToast('Repository cloned!', 'success');
      await loadProjects();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setCloning(false);
    }
  };

  const handleOpenFolder = async (e, id) => {
    e.stopPropagation();
    setBusyId(`open-${id}`);
    try {
      await api.openFolder(id);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      await api.deleteProject(deleteTarget.id);
      showToast(`Deleted ${deleteTarget.name}`, 'success');
      setDeleteTarget(null);
      await loadProjects();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="h-full overflow-y-auto st-page-bg">
      <div className="max-w-7xl mx-auto p-6 md:p-8 space-y-6 animate-fade-in">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Projects Hub
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 flex items-center gap-1.5">
              <HardDrive className="w-3.5 h-3.5 text-blue-500" />
              Workspace:{' '}
              <span className="font-mono px-2 py-0.5 rounded-md bg-white/80 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-slate-700 dark:text-slate-200">
                {workspaceDir || 'D:\\Projects'}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button onClick={loadProjects} disabled={loading} className="st-btn-secondary">
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button onClick={() => setCloneOpen(true)} className="st-btn-secondary">
              <Download className="w-3.5 h-3.5" />
              Clone Git
            </button>
            <button onClick={() => setNewOpen(true)} className="st-btn-primary">
              <Plus className="w-4 h-4" />
              New Project
            </button>
          </div>
        </div>

        {/* KPI Summary Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          {[
            { label: 'Total Projects', value: counts.all, icon: FolderGit2, color: 'text-blue-600 dark:text-blue-400', bg: 'bg-blue-50 dark:bg-blue-950/60' },
            { label: 'Running Live', value: counts.running, icon: Radio, color: 'text-emerald-600 dark:text-emerald-400', bg: 'bg-emerald-50 dark:bg-emerald-950/60' },
            { label: 'Git Repositories', value: counts.git, icon: GitBranch, color: 'text-orange-600 dark:text-orange-400', bg: 'bg-orange-50 dark:bg-orange-950/60' },
            { label: 'Local / SVN', value: counts.local + counts.svn, icon: Folder, color: 'text-indigo-600 dark:text-indigo-400', bg: 'bg-indigo-50 dark:bg-indigo-950/60' },
          ].map(({ label, value, icon: Icon, color, bg }) => (
            <div key={label} className="st-card p-4 flex items-center justify-between">
              <div>
                <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">{label}</div>
                <div className="text-2xl font-display font-extrabold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                  {value}
                </div>
              </div>
              <div className={`w-10 h-10 rounded-2xl ${bg} ${color} flex items-center justify-center shrink-0`}>
                <Icon className="w-5 h-5" />
              </div>
            </div>
          ))}
        </div>

        {/* Filter Bar & Search */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex p-1 rounded-2xl bg-white/90 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm">
            {[
              { key: 'all', label: 'All' },
              { key: 'git', label: 'Git' },
              { key: 'local', label: 'Local' },
              { key: 'svn', label: 'SVN' },
            ].map((tab) => {
              const active = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  onClick={() => setActiveTab(tab.key)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition flex items-center gap-1.5 ${
                    active
                      ? 'bg-slate-900 text-white dark:bg-blue-600 shadow-sm'
                      : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded-full tabular-nums ${
                      active ? 'bg-white/20 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {counts[tab.key]}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search projects or stack..."
              className="st-input pl-9 py-2 text-xs"
            />
          </div>
        </div>

        {/* Projects Table Card */}
        <div className="st-card overflow-hidden">
          {loading ? (
            <div className="p-6 space-y-3">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-14 rounded-xl bg-slate-100 dark:bg-slate-800/60 animate-pulse" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-14 text-center space-y-3">
              <div className="w-14 h-14 mx-auto rounded-3xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                <FolderGit2 className="w-7 h-7" />
              </div>
              <div className="font-display text-base font-bold text-slate-800 dark:text-slate-100">
                No {activeTab === 'all' ? '' : activeTab.toUpperCase() + ' '}projects found
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto leading-relaxed">
                Create a starter project or clone a Git repository into{' '}
                <span className="font-mono text-slate-700 dark:text-slate-200">{workspaceDir}</span>.
              </p>
              <div className="pt-2 flex justify-center gap-2">
                <button onClick={() => setNewOpen(true)} className="st-btn-primary">
                  <Plus className="w-4 h-4" />
                  Create Project
                </button>
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50/90 dark:bg-slate-800/40 border-b border-slate-200/80 dark:border-slate-800 text-[10px] font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400">
                    <th className="px-5 py-3.5">Project</th>
                    <th className="px-4 py-3.5">VCS / Branch</th>
                    <th className="px-4 py-3.5">Stack</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {filtered.map((p) => (
                    <tr
                      key={p.id}
                      onClick={() => navigate(`/projects/${encodeURIComponent(p.id)}`)}
                      className="group hover:bg-blue-50/40 dark:hover:bg-blue-950/20 cursor-pointer transition"
                    >
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500/15 to-indigo-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0 border border-blue-200/40 dark:border-blue-800/40">
                            <FolderGit2 className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="font-bold text-sm text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition">
                              {p.name}
                            </div>
                            <div className="text-[11px] font-mono text-slate-400 mt-0.5 truncate max-w-md">
                              {p.path}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                          {p.vcs === 'git' && <GitBranch className="w-3 h-3 text-orange-500" />}
                          {p.vcs}
                        </div>
                        {p.git?.branch && (
                          <div className="text-[11px] text-slate-500 mt-1 font-mono">
                            {p.git.branch}
                            {p.git.dirtyCount > 0 && (
                              <span className="ml-1.5 px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 text-[10px] font-sans font-semibold">
                                {p.git.dirtyCount} mod
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex flex-wrap gap-1">
                          {p.stack.map((s) => (
                            <span
                              key={s}
                              className="px-2 py-0.5 rounded-lg text-[11px] font-semibold bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-100 dark:border-blue-900/60"
                            >
                              {s}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        {p.running ? (
                          <div className="flex flex-col gap-0.5">
                            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                              Running
                            </span>
                            {p.urls?.[0] && (
                              <a
                                href={p.urls[0]}
                                target="_blank"
                                rel="noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="text-[11px] text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-0.5 font-mono"
                              >
                                {p.urls[0]}
                                <ExternalLink className="w-2.5 h-2.5" />
                              </a>
                            )}
                          </div>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400">
                            <span className="w-1.5 h-1.5 rounded-full bg-slate-300 dark:bg-slate-600" />
                            Stopped
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-4 text-right">
                        <div className="inline-flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                          <button
                            onClick={() => navigate(`/projects/${encodeURIComponent(p.id)}`)}
                            className="p-2 rounded-xl text-slate-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/50 transition"
                            title="Open Workspace"
                          >
                            <Play className="w-4 h-4" />
                          </button>
                          <button
                            onClick={(e) => handleOpenFolder(e, p.id)}
                            disabled={busyId === `open-${p.id}`}
                            className="p-2 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:hover:text-white dark:hover:bg-slate-800 transition"
                            title="Open Folder"
                          >
                            {busyId === `open-${p.id}` ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <FolderOpen className="w-4 h-4" />
                            )}
                          </button>
                          <button
                            onClick={() => setDeleteTarget(p)}
                            className="p-2 rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition"
                            title="Delete Project"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                          <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-blue-500 group-hover:translate-x-0.5 transition ml-1" />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Create Project Modal */}
      <Modal
        open={newOpen}
        onClose={() => setNewOpen(false)}
        title="Create New Project"
        subtitle={`Created directly inside ${workspaceDir}`}
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">Project Name</label>
            <input
              required
              autoFocus
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. portfolio-web"
              className="st-input"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">Template</label>
            <select value={newTemplate} onChange={(e) => setNewTemplate(e.target.value)} className="st-input">
              <option value="static">HTML / CSS / JS (Built-in Preview Server)</option>
              <option value="node">Node.js HTTP API</option>
            </select>
          </div>
          <label className="flex items-center gap-2.5 text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70">
            <input type="checkbox" checked={newGit} onChange={(e) => setNewGit(e.target.checked)} className="rounded w-4 h-4" />
            Initialize Git repository automatically
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setNewOpen(false)} className="st-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={creating} className="st-btn-primary">
              {creating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Create Project
            </button>
          </div>
        </form>
      </Modal>

      {/* Clone Repo Modal */}
      <Modal
        open={cloneOpen}
        onClose={() => setCloneOpen(false)}
        title="Clone Git Repository"
        subtitle="Clone directly into your local Soft-Tech workspace"
      >
        <form onSubmit={handleClone} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">Repository URL</label>
            <input
              required
              autoFocus
              value={cloneUrl}
              onChange={(e) => setCloneUrl(e.target.value)}
              placeholder="https://github.com/user/repo.git"
              className="st-input font-mono text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
              Folder Name (optional)
            </label>
            <input
              value={cloneFolder}
              onChange={(e) => setCloneFolder(e.target.value)}
              placeholder="Leave empty to use repository name"
              className="st-input"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCloneOpen(false)} className="st-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={cloning} className="st-btn-primary">
              {cloning && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Clone Repository
            </button>
          </div>
        </form>
      </Modal>

      {/* Safe Delete Confirmation Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Project"
        subtitle="This action permanently deletes the folder from your disk."
        width="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Are you sure you want to delete <strong>{deleteTarget?.name}</strong>?
          </p>
          <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-800 font-mono text-[11px] text-slate-600 dark:text-slate-300 break-all border border-slate-200 dark:border-slate-700">
            {deleteTarget?.path}
          </div>
          <div className="flex justify-end gap-2">
            <button autoFocus onClick={() => setDeleteTarget(null)} className="st-btn-secondary">
              Cancel
            </button>
            <button
              onClick={handleDelete}
              disabled={deleting}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold shadow-sm disabled:opacity-50 transition"
            >
              {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Delete Permanently
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
