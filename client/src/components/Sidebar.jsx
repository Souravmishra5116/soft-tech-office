import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  Box,
  FolderGit2,
  Users,
  Sparkles,
  Settings,
  Gauge,
  Wifi,
  WifiOff,
  Sun,
  Moon,
  Crown,
} from 'lucide-react';
import { useOffice } from '../context/OfficeContext.jsx';
import { api } from '../api/client.js';

function formatTokens(n = 0) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return String(n);
}

const NAV_ITEMS = [
  { to: '/', label: '3D Office', sub: 'Virtual floor', icon: Box, end: true },
  { to: '/projects', label: 'Projects Hub', sub: 'Git & Local', icon: FolderGit2 },
  { to: '/teams', label: 'Team', sub: 'AI devs', icon: Users },
  { to: '/automation', label: 'Automation', sub: 'Workflows', icon: Sparkles },
  { to: '/settings', label: 'Settings', sub: 'Keys & UI', icon: Settings },
];

export function Sidebar() {
  const { settings, setSettings, tokenUsage, wsConnected, projectsCount, runningCount, team } = useOffice();

  const toggleTheme = async () => {
    const next = settings.theme === 'dark' ? 'light' : 'dark';
    setSettings((s) => ({ ...s, theme: next }));
    try {
      const res = await api.saveSettings({ theme: next });
      setSettings(res.settings);
    } catch {
      // ignore
    }
  };

  const fhPct = Math.min(100, tokenUsage?.fiveHour?.pct || 0);
  const wkPct = Math.min(100, tokenUsage?.weekly?.pct || 0);
  const workingCount = team.filter((m) => m.status === 'working').length;
  const initials = (settings.managerName || 'MM')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <aside className="w-[248px] shrink-0 h-full flex flex-col bg-white/95 dark:bg-slate-950/95 border-r border-slate-200/80 dark:border-slate-800/80 select-none backdrop-blur-xl">
      {/* Brand Header */}
      <div className="px-4 py-4 border-b border-slate-200/70 dark:border-slate-800/70 flex items-center justify-between">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="relative w-10 h-10 rounded-2xl bg-gradient-to-br from-blue-600 via-indigo-600 to-sky-400 flex items-center justify-center shadow-glow shrink-0">
            <span className="font-display text-white font-extrabold text-sm tracking-tight">ST</span>
            <span
              className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white dark:border-slate-950 ${
                wsConnected ? 'bg-emerald-400' : 'bg-amber-400 animate-pulse'
              }`}
            />
          </div>
          <div className="min-w-0">
            <div className="font-display font-extrabold text-[15px] tracking-tight text-slate-900 dark:text-white leading-none flex items-center">
              SOFT<span className="text-sky-500 mx-[1px]">·</span>TECH
            </div>
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 mt-1 truncate">
              Virtual 3D Office
            </div>
          </div>
        </div>

        <button
          onClick={toggleTheme}
          title={`Switch to ${settings.theme === 'dark' ? 'Light' : 'Dark'} theme`}
          aria-label={`Switch to ${settings.theme === 'dark' ? 'Light' : 'Dark'} theme`}
          className="p-2 rounded-xl bg-slate-100/90 hover:bg-slate-200/70 dark:bg-slate-900 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200/70 dark:border-slate-800 transition active:scale-95"
        >
          {settings.theme === 'dark' ? (
            <Sun className="w-4 h-4 text-amber-400" />
          ) : (
            <Moon className="w-4 h-4 text-indigo-500" />
          )}
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        <div className="px-2.5 pt-1 pb-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-400 dark:text-slate-500">
          Workspace
        </div>

        {NAV_ITEMS.map(({ to, label, sub, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `group relative flex items-center justify-between px-3 py-2.5 rounded-2xl transition-all duration-150 ${
                isActive
                  ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-glow'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100/90 dark:hover:bg-slate-900/90 hover:text-slate-900 dark:hover:text-white'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span className="flex items-center gap-3 min-w-0">
                  <span
                    className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-100 dark:bg-slate-900 text-slate-500 dark:text-slate-400 group-hover:bg-white dark:group-hover:bg-slate-800 group-hover:text-blue-600 dark:group-hover:text-blue-400'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[13px] font-semibold leading-tight truncate">{label}</span>
                    <span
                      className={`block text-[10px] leading-tight mt-0.5 truncate ${
                        isActive ? 'text-blue-100/85' : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {sub}
                    </span>
                  </span>
                </span>

                {to === '/projects' && projectsCount > 0 && (
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full tabular-nums ${
                      runningCount > 0
                        ? isActive
                          ? 'bg-emerald-400 text-slate-950'
                          : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300'
                        : isActive
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {runningCount > 0 ? `${runningCount} live` : projectsCount}
                  </span>
                )}

                {to === '/teams' && team.length > 0 && (
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full tabular-nums ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {workingCount > 0 ? `${workingCount} AI` : team.length}
                  </span>
                )}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Bottom Widgets */}
      <div className="p-3 border-t border-slate-200/70 dark:border-slate-800/70 space-y-2.5">
        {/* Usage Limits Card */}
        <div className="rounded-2xl p-3.5 bg-gradient-to-br from-slate-50 via-blue-50/40 to-sky-50/30 dark:from-slate-900 dark:via-slate-900/90 dark:to-blue-950/25 border border-slate-200/80 dark:border-slate-800/90">
          <div className="flex items-center justify-between mb-3">
            <span className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              <Gauge className="w-3.5 h-3.5 text-blue-500" />
              Usage Limits
            </span>
            <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-blue-100/90 text-blue-700 dark:bg-blue-950/80 dark:text-blue-300 border border-blue-200/60 dark:border-blue-800/60">
              {settings.activeProvider || 'local'}
            </span>
          </div>

          {/* 5-Hour Limit */}
          <div className="mb-3">
            <div className="flex justify-between text-[11px] mb-1.5">
              <span className="text-slate-500 dark:text-slate-400 font-medium">5-Hour Window</span>
              <span className="font-mono font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
                {formatTokens(tokenUsage?.fiveHour?.used)} / {formatTokens(tokenUsage?.fiveHour?.limit)}
              </span>
            </div>
            <div className="h-2 rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  fhPct >= 90
                    ? 'bg-gradient-to-r from-red-500 to-rose-500'
                    : fhPct >= 70
                    ? 'bg-gradient-to-r from-amber-500 to-orange-500'
                    : 'bg-gradient-to-r from-blue-600 to-sky-400'
                }`}
                style={{ width: `${Math.max(fhPct, tokenUsage?.fiveHour?.used > 0 ? 4 : 0)}%` }}
              />
            </div>
          </div>

          {/* Weekly Limit */}
          <div>
            <div className="flex justify-between text-[11px] mb-1.5">
              <span className="text-slate-500 dark:text-slate-400 font-medium">Weekly Quota</span>
              <span className="font-mono font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
                {formatTokens(tokenUsage?.weekly?.used)} / {formatTokens(tokenUsage?.weekly?.limit)}
              </span>
            </div>
            <div className="h-2 rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  wkPct >= 90
                    ? 'bg-gradient-to-r from-red-500 to-rose-500'
                    : wkPct >= 70
                    ? 'bg-gradient-to-r from-amber-500 to-orange-500'
                    : 'bg-gradient-to-r from-emerald-500 to-teal-400'
                }`}
                style={{ width: `${Math.max(wkPct, tokenUsage?.weekly?.used > 0 ? 4 : 0)}%` }}
              />
            </div>
          </div>
        </div>

        {/* Manager Profile + WS Status */}
        <div className="flex items-center justify-between p-2 rounded-2xl bg-slate-50/90 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800/70">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-slate-800 to-slate-600 dark:from-blue-600 dark:to-indigo-600 flex items-center justify-center text-white text-[11px] font-bold shrink-0">
              {initials}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-900 dark:text-white truncate flex items-center gap-1">
                {settings.managerName}
                <Crown className="w-3 h-3 text-amber-500 shrink-0" />
              </div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                {settings.managerTitle}
              </div>
            </div>
          </div>

          <div
            title={wsConnected ? 'WebSocket Connected' : 'Reconnecting...'}
            className={`shrink-0 flex items-center gap-1 text-[10px] font-bold px-2 py-1 rounded-full ${
              wsConnected
                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-400 border border-emerald-200/60 dark:border-emerald-800/60'
                : 'bg-amber-50 text-amber-700 dark:bg-amber-950/70 dark:text-amber-400 border border-amber-200/60 dark:border-amber-800/60'
            }`}
          >
            {wsConnected ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
            {wsConnected ? 'Live' : 'Sync'}
          </div>
        </div>
      </div>
    </aside>
  );
}
