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
  { id: 'ball', label: 'Emit 1 Ball', icon: CircleDot, primary: true },
  { id: 'start', label: 'Start', icon: Play },
  { id: 'pause', label: 'Pause', icon: Pause },
  { id: 'resume', label: 'Resume', icon: RefreshCw },
  { id: 'fast_forward', label: 'Fast Forward', icon: FastForward },
  { id: 'reset', label: 'Soft Reset', icon: RotateCcw }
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
    <section
      className="kb-card rounded-2xl p-4 sm:p-5"
      style={{ borderColor: 'var(--kb-six-border)' }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg"
            style={{ backgroundColor: 'var(--kb-six-soft)', color: 'var(--kb-six)' }}
          >
            <ShieldCheck className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-sm font-bold" style={{ color: 'var(--kb-ink)' }}>
              Admin Simulator Controls
            </h2>
            <p className="text-xs" style={{ color: 'var(--kb-ink-muted)' }}>
              Match <code style={{ color: 'var(--kb-six)' }}>{matchId}</code> • Cycle{' '}
              <strong style={{ color: 'var(--kb-ink)' }}>{scoreboard?.cycle ?? 1}</strong> • Last seq{' '}
              <strong style={{ color: 'var(--kb-ink)' }}>{scoreboard?.lastSeq ?? 0}</strong>
            </p>
          </div>
        </div>

        <span
          className="rounded-full border px-2.5 py-1 text-[11px] font-semibold"
          style={
            scoreboard?.isSimulatorRunning
              ? {
                  backgroundColor: 'var(--kb-brand-soft)',
                  borderColor: 'var(--kb-brand-border)',
                  color: 'var(--kb-brand-ink)'
                }
              : {
                  backgroundColor: 'var(--kb-six-soft)',
                  borderColor: 'var(--kb-six-border)',
                  color: 'var(--kb-six)'
                }
          }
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
              className="inline-flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold transition-opacity hover:opacity-90 disabled:opacity-50"
              style={
                item.primary
                  ? {
                      backgroundColor: 'var(--kb-brand)',
                      borderColor: 'var(--kb-brand)',
                      color: '#ffffff'
                    }
                  : {
                      backgroundColor: 'var(--kb-surface-elevated)',
                      borderColor: 'var(--kb-border-strong)',
                      color: 'var(--kb-ink)'
                    }
              }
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

      <div
        className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-3"
        style={{ borderColor: 'var(--kb-border)' }}
      >
        <p className="text-[11px]" style={{ color: 'var(--kb-ink-muted)' }}>
          Soft reset starts a new cycle keeping <code>seq</code> strictly increasing. Hard reset clears all balls & predictions.
        </p>
        <button
          type="button"
          disabled={Boolean(busyAction)}
          onClick={() => runAction('reset', { hardReset: true })}
          className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[11px] font-semibold transition-opacity hover:opacity-90 disabled:opacity-50"
          style={{
            backgroundColor: 'var(--kb-wicket-soft)',
            borderColor: 'var(--kb-wicket-border)',
            color: 'var(--kb-wicket)'
          }}
        >
          {busyAction === 'reset_hard' ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <RotateCcw className="h-3.5 w-3.5" />
          )}
          <span>Hard Reset DB</span>
        </button>
      </div>
    </section>
  );
}
