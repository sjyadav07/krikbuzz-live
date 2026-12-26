import { useState } from 'react';
import { Trophy, Target, Lock, Loader2, CheckCircle2 } from 'lucide-react';
import { api } from '../lib/api.js';

const BUCKETS = [
  { id: '0-5', label: '0–5 runs', hint: 'Tight over' },
  { id: '6-10', label: '6–10 runs', hint: 'Steady over' },
  { id: '11+', label: '11+ runs', hint: 'Big over!' }
];

export function PredictionsPanel({
  matchId,
  scoreboard,
  user,
  token,
  myPredictions,
  mySummary,
  leaderboard,
  onPredictionSubmitted,
  onRequireAuth,
  onToast
}) {
  const [selectedBucket, setSelectedBucket] = useState('6-10');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const innings = scoreboard?.currentInnings || 1;
  const maxOvers = scoreboard?.oversPerInnings || 5;
  const currentOver = scoreboard?.currentOver || 1;
  const ballInOver = scoreboard?.ballInOver || 0;

  const activeInningsObj = scoreboard?.innings?.find((i) => i.innings === innings);
  const currentOverStarted =
    Boolean(activeInningsObj?.runsPerOver?.some((o) => o.over === currentOver)) ||
    ballInOver > 0;

  const targetOver =
    scoreboard?.status === 'innings_break'
      ? 1
      : currentOverStarted
        ? currentOver + 1
        : currentOver;

  const targetInnings = scoreboard?.status === 'innings_break' ? 2 : innings;
  const canPredict =
    scoreboard?.status !== 'completed' && targetOver >= 1 && targetOver <= maxOvers;

  const alreadyPredicted = myPredictions.some(
    (p) => p.innings === targetInnings && p.over === targetOver
  );

  const handleSubmit = async () => {
    if (!user || !token) {
      onRequireAuth?.();
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      const res = await api.submitPrediction(
        matchId,
        {
          innings: targetInnings,
          over: targetOver,
          bucket: selectedBucket
        },
        token
      );
      onPredictionSubmitted?.(res.prediction);
      onToast?.({
        type: 'success',
        title: 'Prediction Locked In!',
        message: `Picked ${selectedBucket} runs for Inn ${targetInnings}, Over ${targetOver}.`
      });
    } catch (err) {
      setError(err.message || 'Could not submit prediction');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <section className="kb-card rounded-2xl p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg"
              style={{ backgroundColor: 'var(--kb-brand-soft)', color: 'var(--kb-brand)' }}
            >
              <Target className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-sm font-bold" style={{ color: 'var(--kb-ink)' }}>
                Predict the Next Over
              </h2>
              <p className="text-[11px]" style={{ color: 'var(--kb-ink-muted)' }}>
                10 pts exact • 3 pts close • Locks as soon as the over starts
              </p>
            </div>
          </div>

          {canPredict && (
            <span
              className="rounded-full border px-2.5 py-1 text-[11px] font-semibold"
              style={{
                backgroundColor: 'var(--kb-brand-soft)',
                borderColor: 'var(--kb-brand-border)',
                color: 'var(--kb-brand-ink)'
              }}
            >
              Inn {targetInnings} • Over {targetOver}
            </span>
          )}
        </div>

        {!canPredict ? (
          <div
            className="mt-4 flex items-center gap-2 rounded-xl border px-3.5 py-3 text-xs"
            style={{
              backgroundColor: 'var(--kb-surface-elevated)',
              borderColor: 'var(--kb-border)',
              color: 'var(--kb-ink-muted)'
            }}
          >
            <Lock className="h-4 w-4 shrink-0" style={{ color: 'var(--kb-six)' }} />
            <span>
              {scoreboard?.status === 'completed'
                ? 'Match complete — predictions reopen on the next cycle.'
                : 'Final over is underway — all overs for this innings are locked.'}
            </span>
          </div>
        ) : alreadyPredicted ? (
          <div
            className="mt-4 flex items-center gap-2 rounded-xl border px-3.5 py-3 text-xs"
            style={{
              backgroundColor: 'var(--kb-brand-soft)',
              borderColor: 'var(--kb-brand-border)',
              color: 'var(--kb-brand-ink)'
            }}
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>
              Your prediction for <strong>Innings {targetInnings}, Over {targetOver}</strong> is locked in. Points update automatically when the over finishes.
            </span>
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            <div className="grid grid-cols-3 gap-2">
              {BUCKETS.map((b) => {
                const active = selectedBucket === b.id;
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setSelectedBucket(b.id)}
                    className="rounded-xl border px-2 py-3 text-center transition-colors"
                    style={
                      active
                        ? {
                            backgroundColor: 'var(--kb-brand-soft)',
                            borderColor: 'var(--kb-brand)',
                            color: 'var(--kb-ink)'
                          }
                        : {
                            backgroundColor: 'var(--kb-surface-elevated)',
                            borderColor: 'var(--kb-border)',
                            color: 'var(--kb-ink-secondary)'
                          }
                    }
                  >
                    <p className="text-sm font-extrabold tabular-nums">{b.label}</p>
                    <p className="mt-0.5 text-[10px]" style={{ color: 'var(--kb-ink-muted)' }}>
                      {b.hint}
                    </p>
                  </button>
                );
              })}
            </div>

            {error && (
              <div
                className="rounded-xl border px-3 py-2 text-xs font-medium"
                style={{
                  backgroundColor: 'var(--kb-wicket-soft)',
                  borderColor: 'var(--kb-wicket-border)',
                  color: 'var(--kb-wicket)'
                }}
              >
                {error}
              </div>
            )}

            <button
              type="button"
              disabled={submitting}
              onClick={handleSubmit}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-semibold text-white transition-opacity hover:opacity-95 disabled:opacity-60 sm:text-sm"
              style={{ backgroundColor: 'var(--kb-brand)' }}
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>
                {user
                  ? `Lock in "${selectedBucket}" for Over ${targetOver}`
                  : 'Sign in to submit prediction'}
              </span>
            </button>
          </div>
        )}

        {user && (
          <div
            className="mt-4 grid grid-cols-3 gap-2 border-t pt-3 text-center"
            style={{ borderColor: 'var(--kb-border)' }}
          >
            {[
              { label: 'Points', value: mySummary?.totalPoints ?? 0, color: 'var(--kb-brand-ink)' },
              { label: 'Exact', value: mySummary?.correctCount ?? 0, color: 'var(--kb-ink)' },
              { label: 'Pending', value: mySummary?.pendingCount ?? 0, color: 'var(--kb-six)' }
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-xl py-2"
                style={{ backgroundColor: 'var(--kb-surface-elevated)' }}
              >
                <p
                  className="text-[10px] font-semibold uppercase tracking-wider"
                  style={{ color: 'var(--kb-ink-muted)' }}
                >
                  {stat.label}
                </p>
                <p
                  className="mt-0.5 text-base font-extrabold tabular-nums"
                  style={{ color: stat.color }}
                >
                  {stat.value}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {user && myPredictions.length > 0 && (
        <section className="kb-card rounded-2xl p-4 sm:p-5">
          <h3
            className="text-xs font-bold uppercase tracking-wider"
            style={{ color: 'var(--kb-ink-secondary)' }}
          >
            My Predictions
          </h3>
          <div className="mt-2.5">
            {myPredictions.slice(0, 8).map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between border-b py-2.5 text-xs last:border-b-0"
                style={{ borderColor: 'var(--kb-border)' }}
              >
                <div className="flex items-center gap-2">
                  <span className="font-semibold" style={{ color: 'var(--kb-ink)' }}>
                    Inn {p.innings} • Ov {p.over}
                  </span>
                  <span
                    className="rounded px-1.5 py-0.5 text-[11px] font-bold"
                    style={{
                      backgroundColor: 'var(--kb-surface-muted)',
                      color: 'var(--kb-ink-secondary)'
                    }}
                  >
                    {p.bucket}
                  </span>
                </div>
                {p.status === 'scored' ? (
                  <div className="flex items-center gap-2">
                    <span className="text-[11px]" style={{ color: 'var(--kb-ink-muted)' }}>
                      Actual: {p.actualRuns} ({p.actualBucket})
                    </span>
                    <span
                      className="rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums"
                      style={
                        p.points === 10
                          ? { backgroundColor: 'var(--kb-brand-soft)', color: 'var(--kb-brand-ink)' }
                          : p.points === 3
                            ? { backgroundColor: 'var(--kb-six-soft)', color: 'var(--kb-six)' }
                            : { backgroundColor: 'var(--kb-surface-muted)', color: 'var(--kb-ink-muted)' }
                      }
                    >
                      +{p.points}
                    </span>
                  </div>
                ) : (
                  <span
                    className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
                    style={{ backgroundColor: 'var(--kb-info-soft)', color: 'var(--kb-info)' }}
                  >
                    Pending
                  </span>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Live Leaderboard */}
      <section className="kb-card rounded-2xl p-4 sm:p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Trophy className="h-4 w-4" style={{ color: 'var(--kb-six)' }} />
            <h3
              className="text-xs font-bold uppercase tracking-wider"
              style={{ color: 'var(--kb-ink)' }}
            >
              Live Fan Leaderboard
            </h3>
          </div>
          <span className="text-[11px]" style={{ color: 'var(--kb-ink-muted)' }}>
            {leaderboard.length} ranked
          </span>
        </div>

        {leaderboard.length === 0 ? (
          <p className="py-8 text-center text-xs" style={{ color: 'var(--kb-ink-muted)' }}>
            No predictions scored yet — be the first fan on the board.
          </p>
        ) : (
          <div className="mt-3 space-y-1">
            {leaderboard.map((entry) => {
              const isMe = user && String(user.id) === String(entry.userId);
              const rankBadge =
                entry.rank === 1
                  ? { backgroundColor: '#d9822b', color: '#fff' }
                  : entry.rank === 2
                    ? { backgroundColor: '#94a3b8', color: '#fff' }
                    : entry.rank === 3
                      ? { backgroundColor: '#a16207', color: '#fff' }
                      : { backgroundColor: 'var(--kb-surface-muted)', color: 'var(--kb-ink-secondary)' };

              return (
                <div
                  key={entry.userId}
                  className="flex items-center justify-between gap-2 rounded-xl px-2.5 py-2.5 text-xs"
                  style={{
                    backgroundColor: isMe ? 'var(--kb-brand-soft)' : 'transparent'
                  }}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold tabular-nums"
                      style={rankBadge}
                    >
                      {entry.rank}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-semibold" style={{ color: 'var(--kb-ink)' }}>
                        {entry.name}{' '}
                        {isMe && (
                          <span style={{ color: 'var(--kb-brand-ink)' }}>(You)</span>
                        )}
                      </p>
                      <p className="text-[10px]" style={{ color: 'var(--kb-ink-muted)' }}>
                        {entry.correctPredictions} exact • {entry.adjacentPredictions} close
                      </p>
                    </div>
                  </div>
                  <span
                    className="shrink-0 text-sm font-extrabold tabular-nums"
                    style={{ color: 'var(--kb-brand-ink)' }}
                  >
                    {entry.totalPoints} pts
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
