import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { api } from '../api/client.js';

const OfficeContext = createContext(null);

export function OfficeProvider({ children }) {
  const [team, setTeam] = useState([]);
  const [settings, setSettings] = useState({
    workspaceDir: 'D:\\Projects',
    managerName: 'Manish Maurya',
    managerTitle: 'Engineering Manager',
    theme: 'light',
    quality3D: 'high',
    fiveHourTokenLimit: 250000,
    weeklyTokenLimit: 2000000,
    activeProvider: 'local',
    llmProvider: 'auto',
    keys: { openai: { hasKey: false }, gemini: { hasKey: false }, anthropic: { hasKey: false } },
  });
  const [tokenUsage, setTokenUsage] = useState({
    fiveHour: { used: 0, limit: 250000, pct: 0, calls: 0 },
    weekly: { used: 0, limit: 2000000, pct: 0, calls: 0 },
    recentEvents: [],
  });
  const [wsConnected, setWsConnected] = useState(false);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState(null);
  const [focusRequest, setFocusRequest] = useState(null);
  const [projectsCount, setProjectsCount] = useState(0);
  const [runningCount, setRunningCount] = useState(0);
  const [lastWsEvent, setLastWsEvent] = useState(null);
  const [taskStates, setTaskStates] = useState({});
  const [previewAnimRequest, setPreviewAnimRequest] = useState(null);
  const [forceLunch, setForceLunch] = useState(false);
  const [allSitUntil, setAllSitUntil] = useState(0);
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);

  const showToast = useCallback((message, type = 'info') => {
    setToast({ message, type });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3500);
  }, []);

  const refreshState = useCallback(async () => {
    try {
      const data = await api.getState();
      setTeam(data.team || []);
      setSettings((prev) => data.settings || prev);
      setTokenUsage((prev) => data.tokenUsage || prev);
      setProjectsCount(data.projectsCount || 0);
      setRunningCount(data.runningCount || 0);
      setSelectedEmployeeId((prev) => prev || data.team?.[1]?.id || data.team?.[0]?.id || null);
    } catch (err) {
      console.error('Failed to load office state:', err);
    }
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [settings.theme]);

  useEffect(() => {
    refreshState();
  }, [refreshState]);

  useEffect(() => {
    let ws;
    let reconnectTimer;
    let unmounted = false;

    function connect() {
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      ws = new WebSocket(`${proto}//${window.location.host}/ws`);

      ws.onopen = () => {
        if (!unmounted) setWsConnected(true);
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          setLastWsEvent(msg);
          if (msg.type === 'team_updated' && Array.isArray(msg.payload)) {
            setTeam(msg.payload);
          } else if (msg.type === 'token_usage' && msg.payload) {
            setTokenUsage(msg.payload);
          } else if (msg.type === 'settings_updated' && msg.payload) {
            setSettings(msg.payload);
          } else if (msg.type === 'agent_status' && msg.payload) {
            setTeam((prev) =>
              prev.map((m) =>
                m.id === msg.payload.id ? { ...m, status: msg.payload.status, activity: msg.payload.activity } : m
              )
            );
          } else if (msg.type === 'task_state' && msg.payload?.id) {
            setTaskStates((prev) => ({
              ...prev,
              [msg.payload.id]: { state: msg.payload.state, message: msg.payload.message || '', ts: Date.now() },
            }));
          }
        } catch {
          // ignore invalid frame
        }
      };

      ws.onclose = () => {
        if (!unmounted) {
          setWsConnected(false);
          reconnectTimer = setTimeout(connect, 2500);
        }
      };

      ws.onerror = () => {
        ws.close();
      };
    }

    connect();
    return () => {
      unmounted = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (ws) ws.close();
    };
  }, []);

  const focusEmployee = useCallback((member) => {
    if (!member) return;
    setSelectedEmployeeId(member.id);
    setFocusRequest({ id: member.id, nonce: Date.now() });
  }, []);

  const value = {
    team,
    setTeam,
    settings,
    setSettings,
    tokenUsage,
    setTokenUsage,
    wsConnected,
    selectedEmployeeId,
    setSelectedEmployeeId,
    focusRequest,
    focusEmployee,
    projectsCount,
    setProjectsCount,
    runningCount,
    setRunningCount,
    lastWsEvent,
    taskStates,
    setTaskStates,
    previewAnimRequest,
    setPreviewAnimRequest,
    forceLunch,
    setForceLunch,
    allSitUntil,
    setAllSitUntil,
    refreshState,
    showToast,
  };

  return (
    <OfficeContext.Provider value={value}>
      {children}
      {toast && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 animate-slide-up">
          <div
            className={`flex items-center gap-2.5 pl-3.5 pr-2.5 py-2.5 rounded-2xl shadow-2xl text-xs font-semibold border backdrop-blur-xl ${
              toast.type === 'error'
                ? 'bg-red-600/95 text-white border-red-400/50'
                : toast.type === 'success'
                ? 'bg-emerald-600/95 text-white border-emerald-400/50'
                : 'bg-slate-900/95 text-white border-slate-700/80'
            }`}
          >
            {toast.type === 'error' ? (
              <AlertCircle className="w-4 h-4 shrink-0" />
            ) : toast.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <Info className="w-4 h-4 shrink-0 text-sky-400" />
            )}
            <span>{toast.message}</span>
            <button
              onClick={() => setToast(null)}
              aria-label="Dismiss notification"
              className="p-0.5 rounded-lg hover:bg-white/20 transition"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </OfficeContext.Provider>
  );
}

export function useOffice() {
  return useContext(OfficeContext);
}
