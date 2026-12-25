import { useState } from 'react';
import {
  ShieldCheck,
  Play,
  Pause,
  RotateCcw,
  FastForward,
  CircleDot,
  RefreshCw,
  Loader2
} from 'lucide-react';
import { api } from '../lib/api.js';

const ACTIONS = [
  { id: 'ball', label: 'Emit 1 Ball', icon: CircleDot, style: 'bg-emerald-500 text-slate-950 hover:bg-emerald-400' },
  { id: 'start', label: 'Start', icon: Play, style: 'bg-sky-500/20 text-sky-200 border border-sky-500/40 hover:bg-sky-500/30' },
  { id: 'pause', label: 'Pause', icon: Pause, style: 'bg-amber-500/20 text-amber-200 border border-amber-500/40 hover:bg-amber-500/30' },
  { id: 'resume', label: 'Resume', icon: RefreshCw, style: 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/40 hover:bg-emerald-500/30' },
  { id: 'fast_forward', label: 'Fast Forward', icon: FastForward, style: 'bg-violet-500/20 text-violet-200 border border-violet-500/40 hover:bg-violet-500/30' },
  { id: 'reset', label: 'Soft Reset', icon: RotateCcw, style: 'bg-rose-500/20 text-rose-200 border border-rose-500/40 hover:bg-rose-500/30' }
];

export function AdminPanel({ matchId, token, scoreboard, onActionComplete, onToast }) {
  const [busyAction, setBusyAction] = useState(null);

  const runAction = async (action, extra = {}) => {
    setBusyAction(action + (extra.hardReset ? '_hard' : ''));
    try {
      const res = await api.simulate(matchId, { action, ...extra }, token);
      onActionComplete?.(res);
      onToast?.({
        type: 'success',
        title: 'Simulator Updated',
        message:
          action === 'fast_forward'
            ? `Fast-forwarded ${res.emittedCount || 0} balls.`
            : `Action "${action}" executed successfully.`
      });
    } catch (err) {
      onToast?.({
        type: 'error',
        title: 'Admin Action Failed',
        message: err.message
      });
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <section className="space-y-4">
      <div className="rounded-2xl border border-amber-500/30 bg-[#0e1726] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-amber-400" />
            <div>
              <h2 className="text-sm font-bold text-white">Admin Simulator Controls</h2>
              <p className="text-xs text-slate-400">
                Match <code className="text-amber-300">{matchId}</code> • Cycle{' '}
                <strong className="text-white">{scoreboard?.cycle ?? 1}</strong> • Last seq{' '}
                <strong className="text-white">{scoreboard?.lastSeq ?? 0}</strong>
              </p>
            </div>
          </div>

          <span
            className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
              scoreboard?.isSimulatorRunning
                ? 'bg-emerald-500/15 text-emerald-300'
                : 'bg-amber-500/15 text-amber-300'
            }`}
          >
            {scoreboard?.isSimulatorRunning ? 'Auto-loop Running' : 'Paused'}
          </span>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {ACTIONS.map((item) => {
            const Icon = item.icon;
            const isBusy = busyAction === item.id;
            return (
              <button
                key={item.id}
                type="button"
                disabled={Boolean(busyAction)}
                onClick={() => runAction(item.id)}
                className={`inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold transition disabled:opacity-50 ${item.style}`}
              >
                {isBusy ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Icon className="h-4 w-4" />
                )}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3">
          <p className="text-[11px] text-slate-400">
            Soft reset starts a new cycle while keeping <code className="text-slate-300">seq</code>{' '}
            strictly increasing. Hard reset wipes all balls & predictions.
          </p>
          <button
            type="button"
            disabled={Boolean(busyAction)}
            onClick={() => runAction('reset', { hardReset: true })}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/50 bg-rose-950/60 px-3 py-1.5 text-[11px] font-semibold text-rose-200 transition hover:bg-rose-900/60 disabled:opacity-50"
          >
            {busyAction === 'reset_hard' ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RotateCcw className="h-3.5 w-3.5" />
            )}
            <span>Hard Reset DB</span>
          </button>
        </div>
      </div>
    </section>
  );
}
