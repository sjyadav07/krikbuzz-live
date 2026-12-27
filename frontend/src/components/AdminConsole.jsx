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

const CONTROLS = [
  { id: 'ball', label: 'Emit Delivery', icon: CircleDot, primary: true },
  { id: 'start', label: 'Start Loop', icon: Play },
  { id: 'pause', label: 'Pause', icon: Pause },
  { id: 'resume', label: 'Resume', icon: RefreshCw },
  { id: 'fast_forward', label: 'Fast Forward', icon: FastForward },
  { id: 'reset', label: 'Soft Reset', icon: RotateCcw }
];

export function AdminConsole({ matchId, token, scoreboard, onActionComplete, onToast }) {
  const [busy, setBusy] = useState(null);

  const run = async (action, extra = {}) => {
    setBusy(action + (extra.hardReset ? '_hard' : ''));
    try {
      const res = await api.simulate(matchId, { action, ...extra }, token);
      onActionComplete?.(res);
      onToast?.({
        type: 'success',
        title: 'Simulator Updated',
        message:
          action === 'fast_forward'
            ? `Fast-forwarded ${res.emittedCount || 0} balls.`
            : `Executed "${action}".`
      });
    } catch (err) {
      onToast?.({
        type: 'error',
        title: 'Action Failed',
        message: err.message
      });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div
        className="flex flex-wrap items-end justify-between gap-3 border-b-2 pb-3"
        style={{ borderColor: 'var(--kb-ink)' }}
      >
        <div>
          <p className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em]" style={{ color: 'var(--kb-gold)' }}>
            <ShieldCheck className="h-3.5 w-3.5" />
            Admin Broadcast Console
          </p>
          <h2 className="font-display mt-0.5 text-2xl font-extrabold tracking-tight" style={{ color: 'var(--kb-ink)' }}>
            Match Simulator · {matchId}
          </h2>
        </div>

        <div className="flex items-center gap-4 text-xs tabular-nums">
          <span>
            <span style={{ color: 'var(--kb-ink-3)' }}>Cycle </span>
            <strong style={{ color: 'var(--kb-ink)' }}>#{scoreboard?.cycle ?? 1}</strong>
          </span>
          <span>
            <span style={{ color: 'var(--kb-ink-3)' }}>Last Seq </span>
            <strong style={{ color: 'var(--kb-ink)' }}>#{scoreboard?.lastSeq ?? 0}</strong>
          </span>
          <span
            className="rounded-sm px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider"
            style={
              scoreboard?.isSimulatorRunning
                ? { backgroundColor: 'var(--kb-brand-soft)', color: 'var(--kb-brand-ink)' }
                : { backgroundColor: 'var(--kb-gold-soft)', color: 'var(--kb-gold)' }
            }
          >
            {scoreboard?.isSimulatorRunning ? 'Running' : 'Paused'}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {CONTROLS.map((ctrl) => {
          const Icon = ctrl.icon;
          const isBusy = busy === ctrl.id;
          return (
            <button
              key={ctrl.id}
              type="button"
              disabled={Boolean(busy)}
              onClick={() => run(ctrl.id)}
              className="inline-flex items-center justify-center gap-2 rounded-sm border px-4 py-3 text-xs font-bold uppercase tracking-wider transition-opacity hover:opacity-90 disabled:opacity-45"
              style={
                ctrl.primary
                  ? { backgroundColor: 'var(--kb-brand)', borderColor: 'var(--kb-brand)', color: '#ffffff' }
                  : { backgroundColor: 'var(--kb-paper)', borderColor: 'var(--kb-rule-strong)', color: 'var(--kb-ink)' }
              }
            >
              {isBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Icon className="h-4 w-4" />}
              <span>{ctrl.label}</span>
            </button>
          );
        })}
      </div>

      <div
        className="flex flex-wrap items-center justify-between gap-4 border-t pt-4"
        style={{ borderColor: 'var(--kb-rule)' }}
      >
        <p className="text-xs" style={{ color: 'var(--kb-ink-3)' }}>
          Soft reset starts a new cycle while keeping <code>seq</code> strictly increasing. Hard reset wipes all balls and predictions.
        </p>
        <button
          type="button"
          disabled={Boolean(busy)}
          onClick={() => run('reset', { hardReset: true })}
          className="inline-flex items-center gap-1.5 rounded-sm border px-3.5 py-2 text-xs font-bold uppercase tracking-wider transition-opacity hover:opacity-90 disabled:opacity-45"
          style={{
            backgroundColor: 'var(--kb-out-soft)',
            borderColor: 'var(--kb-out-line)',
            color: 'var(--kb-out)'
          }}
        >
          {busy === 'reset_hard' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RotateCcw className="h-3.5 w-3.5" />}
          <span>Hard Reset DB</span>
        </button>
      </div>
    </div>
  );
}
