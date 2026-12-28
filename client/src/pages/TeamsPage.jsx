import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  UserPlus,
  Armchair,
  Footprints,
  Trash2,
  MessageSquare,
  Loader2,
  Crown,
  Users,
  Cpu,
} from 'lucide-react';
import { useOffice } from '../context/OfficeContext.jsx';
import { api } from '../api/client.js';
import { Modal } from '../components/Modal.jsx';

export function TeamsPage() {
  const navigate = useNavigate();
  const { team, setTeam, focusEmployee, showToast } = useOffice();

  const [hireOpen, setHireOpen] = useState(false);
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [skill, setSkill] = useState('');
  const [hiring, setHiring] = useState(false);
  const [busyKey, setBusyKey] = useState(null);

  const handleHire = async (e) => {
    e.preventDefault();
    if (!name.trim() || hiring) return;
    setHiring(true);
    try {
      const res = await api.hireMember({
        name: name.trim(),
        role: role.trim() || 'AI Software Engineer',
        skill: skill.trim() || 'Full-Stack Development',
      });
      setTeam(res.team);
      setHireOpen(false);
      setName('');
      setRole('');
      setSkill('');
      showToast(`Hired ${res.member.name}!`, 'success');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setHiring(false);
    }
  };

  const handleMode = async (id, mode) => {
    setBusyKey(`mode-${id}`);
    try {
      const res = await api.setMemberMode(id, mode);
      setTeam(res.team);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusyKey(null);
    }
  };

  const handleRemove = async (m) => {
    setBusyKey(`rm-${m.id}`);
    try {
      const res = await api.removeMember(m.id);
      setTeam(res.team);
      showToast(`Removed ${m.name}`, 'info');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusyKey(null);
    }
  };

  const seated = team.filter((m) => m.mode === 'sit').length;
  const roaming = team.filter((m) => m.mode === 'roam').length;
  const working = team.filter((m) => m.status === 'working').length;

  return (
    <div className="h-full overflow-y-auto st-page-bg">
      <div className="max-w-7xl mx-auto p-6 md:p-8 space-y-6 animate-fade-in">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Team Management
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
              Autonomous developers persisted locally in{' '}
              <span className="font-mono px-1.5 py-0.5 rounded bg-white/80 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
                server/data/team.json
              </span>
            </p>
          </div>

          <button onClick={() => setHireOpen(true)} className="st-btn-primary px-4 py-2.5">
            <UserPlus className="w-4 h-4" />
            Hire AI Developer
          </button>
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          {[
            { label: 'Total Members', value: team.length, icon: Users, color: 'text-indigo-600 dark:text-indigo-400', bg: 'bg-indigo-50 dark:bg-indigo-950/60' },
            { label: 'At Desk', value: seated, icon: Armchair, color: 'text-blue-600 dark:text-blue-400', bg: 'bg-blue-50 dark:bg-blue-950/60' },
            { label: 'Roaming Floor', value: roaming, icon: Footprints, color: 'text-emerald-600 dark:text-emerald-400', bg: 'bg-emerald-50 dark:bg-emerald-950/60' },
            { label: 'Running AI Tasks', value: working, icon: Cpu, color: 'text-amber-600 dark:text-amber-400', bg: 'bg-amber-50 dark:bg-amber-950/60' },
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

        {/* Team Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {team.map((m) => {
            const initials = m.name
              .split(' ')
              .map((p) => p[0])
              .join('')
              .slice(0, 2)
              .toUpperCase();
            const skills = String(m.skill || '')
              .split(/[,&]/)
              .map((s) => s.trim())
              .filter(Boolean);

            return (
              <div
                key={m.id}
                className="group st-card overflow-hidden hover:shadow-elevated hover:-translate-y-0.5 transition-all duration-200 flex flex-col"
              >
                {/* Accent Header Bar */}
                <div
                  className="h-1.5 w-full"
                  style={{
                    background: `linear-gradient(90deg, ${m.accentColor || '#2563eb'}, #38bdf8)`,
                  }}
                />

                <div className="p-5 flex-1 flex flex-col gap-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-12 h-12 rounded-2xl flex items-center justify-center text-white font-display font-extrabold text-sm shrink-0 shadow-md"
                        style={{
                          background: `linear-gradient(135deg, ${m.accentColor || '#2563eb'}, #0ea5e9)`,
                        }}
                      >
                        {initials}
                      </div>
                      <div className="min-w-0">
                        <div className="font-display font-bold text-sm text-slate-900 dark:text-white flex items-center gap-1.5 truncate">
                          {m.name}
                          {m.isManager && <Crown className="w-3.5 h-3.5 text-amber-500 shrink-0" />}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          {m.role}
                        </div>
                      </div>
                    </div>

                    <span
                      className={`shrink-0 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase flex items-center gap-1 ${
                        m.status === 'working'
                          ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300'
                          : m.mode === 'roam'
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300'
                          : 'bg-blue-100 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300'
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          m.status === 'working'
                            ? 'bg-amber-500 animate-pulse'
                            : m.mode === 'roam'
                            ? 'bg-emerald-500'
                            : 'bg-blue-500'
                        }`}
                      />
                      {m.status === 'working' ? 'Working' : m.mode === 'roam' ? 'Roaming' : 'At Desk'}
                    </span>
                  </div>

                  {/* Skill Chips */}
                  <div className="flex flex-wrap gap-1.5">
                    {skills.map((s) => (
                      <span
                        key={s}
                        className="px-2.5 py-1 rounded-lg bg-slate-100/90 dark:bg-slate-800/80 text-[11px] font-medium text-slate-700 dark:text-slate-300 border border-slate-200/60 dark:border-slate-700/60"
                      >
                        {s}
                      </span>
                    ))}
                  </div>

                  {/* Action Footer */}
                  <div className="flex items-center justify-between gap-2 pt-3 mt-auto border-t border-slate-100 dark:border-slate-800">
                    <div className="inline-flex p-0.5 rounded-xl bg-slate-100 dark:bg-slate-800/90 border border-slate-200/60 dark:border-slate-700/60">
                      <button
                        disabled={busyKey === `mode-${m.id}`}
                        onClick={() => handleMode(m.id, 'sit')}
                        className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition disabled:opacity-50 ${
                          m.mode === 'sit'
                            ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-sm'
                            : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                        }`}
                      >
                        {busyKey === `mode-${m.id}` ? <Loader2 className="w-3 h-3 animate-spin" /> : <Armchair className="w-3 h-3" />}
                        Sit
                      </button>
                      <button
                        disabled={busyKey === `mode-${m.id}`}
                        onClick={() => handleMode(m.id, 'roam')}
                        className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition disabled:opacity-50 ${
                          m.mode === 'roam'
                            ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-sm'
                            : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                        }`}
                      >
                        <Footprints className="w-3 h-3" />
                        Roam
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => {
                          focusEmployee(m);
                          navigate('/');
                        }}
                        title="Focus & Chat in 3D Office"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 hover:bg-blue-600 hover:text-white text-[11px] font-semibold transition"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        Chat
                      </button>
                      {!m.isManager && (
                        <button
                          disabled={busyKey === `rm-${m.id}`}
                          onClick={() => handleRemove(m)}
                          title="Remove Developer"
                          className="p-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-400 hover:text-red-600 hover:border-red-200 hover:bg-red-50 dark:hover:bg-red-950/40 transition disabled:opacity-50"
                        >
                          {busyKey === `rm-${m.id}` ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Hire AI Developer Modal */}
      <Modal
        open={hireOpen}
        onClose={() => setHireOpen(false)}
        title="Hire AI Developer"
        subtitle="Add a new autonomous developer agent to your 3D office"
        width="max-w-md"
      >
        <form onSubmit={handleHire} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">Name</label>
            <input
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Aarav Mehta"
              className="st-input"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">Role</label>
            <input
              required
              value={role}
              onChange={(e) => setRole(e.target.value)}
              placeholder="e.g. Backend Engineer"
              className="st-input"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">AI Skill</label>
            <input
              required
              value={skill}
              onChange={(e) => setSkill(e.target.value)}
              placeholder="e.g. Node.js, PostgreSQL, Docker"
              className="st-input"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setHireOpen(false)} className="st-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={hiring} className="st-btn-primary">
              {hiring && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Hire Developer
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
