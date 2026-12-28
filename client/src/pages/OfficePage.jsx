import React, { useEffect, useState } from 'react';
import { Armchair, Footprints, Loader2, RotateCcw, Clock, Monitor, Eye, Sofa, Utensils, Users, CircleDot, Volume2, VolumeX, Sun, Sunset, Moon } from 'lucide-react';
import { OfficeScene } from '../office3d/OfficeScene.jsx';
import { ChatPanel } from '../components/ChatPanel.jsx';
import { useOffice } from '../context/OfficeContext.jsx';
import { officeAudio } from '../office3d/audioManager.js';
import { api } from '../api/client.js';

export function OfficePage() {
  const {
    team,
    setTeam,
    settings,
    selectedEmployeeId,
    focusRequest,
    focusEmployee,
    taskStates,
    previewAnimRequest,
    setPreviewAnimRequest,
    forceLunch,
    allSitUntil,
    setAllSitUntil,
    showToast,
  } = useOffice();
  const [bulkBusy, setBulkBusy] = useState(null);
  const [monitorFocusRequest, setMonitorFocusRequest] = useState(null);
  const [cameraPreset, setCameraPreset] = useState(null);
  const [muted, setMuted] = useState(() => officeAudio.isMuted());
  const [skyPref, setSkyPref] = useState('auto');
  const [allSitRemaining, setAllSitRemaining] = useState(0);
  const [clockText, setClockText] = useState(() =>
    new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  );

  useEffect(() => {
    const id = setInterval(() => {
      setClockText(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
      if (allSitUntil > Date.now()) {
        setAllSitRemaining(Math.ceil((allSitUntil - Date.now()) / 1000));
      } else {
        setAllSitRemaining(0);
      }
    }, 1000);
    return () => clearInterval(id);
  }, [allSitUntil]);

  const handleBulkMode = async (mode) => {
    setBulkBusy(mode);
    setPreviewAnimRequest(null);
    try {
      const res = await api.setAllMode(mode);
      setTeam(res.team);
      if (mode === 'sit') {
        setAllSitUntil(Date.now() + 60_000);
        showToast('All Sit active for 60s — normal life resumes automatically!', 'success');
      } else {
        setAllSitUntil(0);
        showToast('Everyone is roaming & picking activities!', 'success');
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBulkBusy(null);
    }
  };

  const handleViewMonitor = () => {
    const target = team.find((m) => m.id === selectedEmployeeId) || team[0];
    if (!target) return;
    setMonitorFocusRequest({ id: target.id, nonce: Date.now() });
    showToast(`Focused on ${target.name.split(' ')[0]}'s monitor`, 'info');
  };

  const resolvedSkyMode = (() => {
    if (skyPref !== 'auto') return skyPref;
    if (settings.theme === 'dark') return 'night';
    const h = new Date().getHours();
    if (h >= 19 || h < 6) return 'night';
    if (h >= 16 && h < 19) return 'sunset';
    return 'day';
  })();

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    officeAudio.setMuted(next);
    showToast(next ? 'Ambient audio muted' : 'Ambient audio enabled', 'info');
  };

  const cycleSky = () => {
    const order = ['auto', 'day', 'sunset', 'night'];
    const next = order[(order.indexOf(skyPref) + 1) % order.length];
    setSkyPref(next);
    showToast(`Sky lighting: ${next.toUpperCase()}`, 'info');
  };

  return (
    <div className="h-full w-full flex overflow-hidden">
      {/* 3D Virtual Office Viewport */}
      <div className="relative flex-1 min-w-0 h-full overflow-hidden">
        <OfficeScene
          team={team}
          selectedId={selectedEmployeeId}
          onSelectEmployee={focusEmployee}
          focusRequest={focusRequest}
          monitorFocusRequest={monitorFocusRequest}
          cameraPreset={cameraPreset}
          previewAnimRequest={previewAnimRequest}
          taskStates={taskStates}
          allSitUntil={allSitUntil}
          forceLunch={forceLunch}
          skyMode={resolvedSkyMode}
          quality={settings.quality3D}
          isDark={resolvedSkyMode === 'night'}
        />

        {/* Top Floating Status HUD */}
        <div className="pointer-events-none absolute top-4 left-4 right-4 flex flex-wrap items-center justify-between gap-2">
          <div className="pointer-events-auto flex flex-wrap items-center gap-2">
            <div className="st-glass flex items-center gap-2.5 px-3.5 py-2 rounded-2xl">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                SOFT<span className="text-sky-500">·</span>TECH HQ
              </div>
              <span className="w-px h-3.5 bg-slate-300/80 dark:bg-slate-700" />
              <span className="flex items-center gap-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                <Clock className="w-3 h-3 text-blue-500" />
                {clockText}
              </span>
              <span className="w-px h-3.5 bg-slate-300/80 dark:bg-slate-700" />
              <button
                onClick={cycleSky}
                title={`Sky time: ${skyPref} (${resolvedSkyMode})`}
                className="flex items-center gap-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:text-blue-600 transition capitalize"
              >
                {resolvedSkyMode === 'night' ? <Moon className="w-3.5 h-3.5 text-indigo-400" /> : resolvedSkyMode === 'sunset' ? <Sunset className="w-3.5 h-3.5 text-orange-500" /> : <Sun className="w-3.5 h-3.5 text-amber-500" />}
                {skyPref}
              </button>
              <button
                onClick={toggleMute}
                title={muted ? 'Unmute ambient sounds' : 'Mute ambient sounds'}
                aria-label={muted ? 'Unmute ambient sounds' : 'Mute ambient sounds'}
                className={`p-1 rounded-lg transition ${muted ? 'text-slate-400 hover:text-slate-700' : 'bg-emerald-600 text-white shadow-sm'}`}
              >
                {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              </button>
            </div>

            {allSitRemaining > 0 && (
              <div className="st-glass px-3 py-1.5 rounded-2xl text-[11px] font-bold text-blue-700 dark:text-blue-300 tabular-nums">
                All Sit: {allSitRemaining}s left
              </div>
            )}
          </div>

          {/* Camera View Preset Strip */}
          <div className="pointer-events-auto st-glass p-1 rounded-2xl flex items-center gap-1">
            <button onClick={() => setCameraPreset({ mode: 'overview', nonce: Date.now() })} className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 transition">
              <Eye className="w-3.5 h-3.5 text-blue-500" />
              Overview
            </button>
            <button onClick={handleViewMonitor} className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold bg-blue-600 text-white hover:bg-blue-700 shadow-sm transition">
              <Monitor className="w-3.5 h-3.5" />
              View Monitor
            </button>
            <button onClick={() => setCameraPreset({ mode: 'lounge', nonce: Date.now() })} className="hidden sm:flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 transition">
              <Sofa className="w-3.5 h-3.5 text-amber-500" />
              Lounge
            </button>
            <button onClick={() => setCameraPreset({ mode: 'cafeteria', nonce: Date.now() })} className="hidden md:flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 transition">
              <Utensils className="w-3.5 h-3.5 text-rose-500" />
              Cafeteria
            </button>
            <button onClick={() => setCameraPreset({ mode: 'pool', nonce: Date.now() })} className="hidden md:flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 transition">
              <CircleDot className="w-3.5 h-3.5 text-teal-500" />
              Pool
            </button>
            <button onClick={() => setCameraPreset({ mode: 'meeting', nonce: Date.now() })} className="hidden lg:flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 transition">
              <Users className="w-3.5 h-3.5 text-indigo-500" />
              Meeting
            </button>
          </div>
        </div>

        {/* Clean Bottom Control Dock (Test dropdowns moved to Settings -> Developer Controls!) */}
        <div className="absolute bottom-4 left-4 right-4 flex flex-wrap items-end justify-between gap-3 pointer-events-none">
          <div className="pointer-events-auto st-glass p-1.5 rounded-2xl flex items-center gap-1.5">
            <button
              disabled={bulkBusy !== null}
              onClick={() => handleBulkMode('sit')}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/80 hover:bg-blue-600 hover:text-white dark:bg-slate-800/80 dark:hover:bg-blue-600 text-slate-800 dark:text-slate-100 text-xs font-semibold transition active:scale-95 disabled:opacity-50 shadow-sm"
            >
              {bulkBusy === 'sit' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Armchair className="w-3.5 h-3.5" />}
              All Sit (60s)
            </button>
            <button
              disabled={bulkBusy !== null}
              onClick={() => handleBulkMode('roam')}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/80 hover:bg-emerald-600 hover:text-white dark:bg-slate-800/80 dark:hover:bg-emerald-600 text-slate-800 dark:text-slate-100 text-xs font-semibold transition active:scale-95 disabled:opacity-50 shadow-sm"
            >
              {bulkBusy === 'roam' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Footprints className="w-3.5 h-3.5" />}
              All Roam
            </button>
            <button
              onClick={() => setCameraPreset({ mode: 'reset', nonce: Date.now() })}
              title="Reset camera angle"
              aria-label="Reset camera angle"
              className="flex items-center gap-1 px-2.5 py-2 rounded-xl bg-white/80 hover:bg-slate-900 hover:text-white dark:bg-slate-800/80 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 text-xs font-semibold transition active:scale-95 shadow-sm"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Mini Team Quick-Focus Avatars */}
          <div className="pointer-events-auto hidden md:flex items-center gap-1 st-glass px-2 py-1.5 rounded-2xl">
            {team.map((m) => {
              const selected = m.id === selectedEmployeeId;
              return (
                <button
                  key={m.id}
                  onClick={() => focusEmployee(m)}
                  title={`${m.name} — ${m.role}`}
                  className={`relative w-8 h-8 rounded-xl text-[10px] font-extrabold text-white transition-all hover:-translate-y-0.5 ${
                    selected ? 'ring-2 ring-blue-500 ring-offset-2 ring-offset-white dark:ring-offset-slate-900 scale-105' : 'opacity-90 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: m.accentColor || '#2563eb' }}
                >
                  {m.name.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase()}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <ChatPanel />
    </div>
  );
}
