import { useState } from 'react';
import { Trophy, Lock, Loader2, CheckCircle2 } from 'lucide-react';
import { api } from '../lib/api.js';

const BUCKETS = [
  { id: '0-5', label: '0–5', desc: 'Tight bowling over' },
  { id: '6-10', label: '6–10', desc: 'Balanced run rate' },
  { id: '11+', label: '11+', desc: 'Boundary-heavy over' }
];

export function PredictArena({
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
  const [selected, setSelected] = useState('6-10');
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

  const alreadyPicked = myPredictions.some(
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
        { innings: targetInnings, over: targetOver, bucket: selected },
        token
      );
      onPredictionSubmitted?.(res.prediction);
      onToast?.({
        type: 'success',
        title: 'Pick Locked',
        message: `${selected} runs for Inn ${targetInnings}, Over ${targetOver}.`
      });
    } catch (err) {
      setError(err.message || 'Could not submit prediction');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-10">
      {/* Full-width Editorial Predictor Band */}
      <section>
        <div
          className="mb-5 flex flex-wrap items-end justify-between gap-4 border-b-2 pb-3"
          style={{ borderColor: 'var(--kb-ink)' }}
        >
          <div>
            <p
              className="text-[10px] font-bold uppercase tracking-[0.14em]"
              style={{ color: 'var(--kb-brand-ink)' }}
            >
              Over Predictor · 10 pts exact / 3 pts adjacent
            </p>
            <h2 className="font-display mt-0.5 text-2xl font-extrabold tracking-tight" style={{ color: 'var(--kb-ink)' }}>
              {canPredict ? `Innings ${targetInnings} · Over ${targetOver}` : 'Over Predictions'}
            </h2>
          </div>

          {user && (
            <div className="flex items-center gap-6 text-right tabular-nums">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--kb-ink-3)' }}>Points</p>
                <p className="font-display text-xl font-extrabold" style={{ color: 'var(--kb-brand-ink)' }}>
                  {mySummary?.totalPoints ?? 0}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--kb-ink-3)' }}>Exact</p>
                <p className="font-display text-xl font-extrabold" style={{ color: 'var(--kb-ink)' }}>
                  {mySummary?.correctCount ?? 0}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--kb-ink-3)' }}>Pending</p>
                <p className="font-display text-xl font-extrabold" style={{ color: 'var(--kb-gold)' }}>
                  {mySummary?.pendingCount ?? 0}
                </p>
              </div>
            </div>
          )}
        </div>

        {!canPredict ? (
          <div
            className="flex items-center gap-2.5 border-l-4 py-3 pl-4 text-sm"
            style={{ borderColor: 'var(--kb-gold-solid)', color: 'var(--kb-ink-2)' }}
          >
            <Lock className="h-4 w-4 shrink-0" style={{ color: 'var(--kb-gold)' }} />
            <span>
              {scoreboard?.status === 'completed'
                ? 'Match finished — predictions open again on the next cycle.'
                : 'Final over is underway — all overs in this innings are locked.'}
            </span>
          </div>
        ) : alreadyPicked ? (
          <div
            className="flex items-center gap-2.5 border-l-4 py-3 pl-4 text-sm font-medium"
            style={{ borderColor: 'var(--kb-brand)', color: 'var(--kb-brand-ink)' }}
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>
              Your prediction for <strong>Innings {targetInnings}, Over {targetOver}</strong> is locked. Points update automatically after the over completes.
            </span>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {BUCKETS.map((b) => {
                const active = selected === b.id;
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setSelected(b.id)}
                    className="flex items-baseline justify-between border-b-2 px-4 py-5 text-left transition-colors duration-150 sm:block sm:text-center"
                    style={
                      active
                        ? {
                            backgroundColor: 'var(--kb-brand-soft)',
                            borderColor: 'var(--kb-brand)',
                            color: 'var(--kb-ink)'
                          }
                        : {
                            backgroundColor: 'var(--kb-paper)',
                            borderColor: 'var(--kb-rule-strong)',
                            color: 'var(--kb-ink-2)'
                          }
                    }
                  >
                    <span className="font-display text-3xl font-extrabold tracking-tight tabular-nums">
                      {b.label}
                      <span className="ml-1 text-xs font-semibold" style={{ color: 'var(--kb-ink-3)' }}>
                        runs
                      </span>
                    </span>
                    <p className="mt-1 text-xs" style={{ color: 'var(--kb-ink-3)' }}>
                      {b.desc}
                    </p>
                  </button>
                );
              })}
            </div>

            {error && (
              <div
                role="alert"
                className="border-l-4 py-2 pl-3 text-xs font-medium"
                style={{ borderColor: 'var(--kb-out-solid)', color: 'var(--kb-out)' }}
              >
                {error}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs" style={{ color: 'var(--kb-ink-3)' }}>
                One prediction per fan per over. Locks immediately once bowled.
              </p>
              <button
                type="button"
                disabled={submitting}
                onClick={handleSubmit}
                className="inline-flex items-center justify-center gap-2 rounded-sm px-6 py-2.5 text-sm font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
                style={{ backgroundColor: 'var(--kb-brand)' }}
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{user ? `Lock in ${selected} runs` : 'Sign in to predict'}</span>
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Split Broadsheet: Full Leaderboard Left | Your History Right */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        {/* Leaderboard Table */}
        <section>
          <div
            className="mb-2 flex items-center justify-between border-b-2 pb-1.5"
            style={{ borderColor: 'var(--kb-ink)' }}
          >
            <h3 className="font-display inline-flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider" style={{ color: 'var(--kb-ink)' }}>
              <Trophy className="h-4 w-4" strokeWidth={1.65} style={{ color: 'var(--kb-gold)' }} />
              Leaderboard
            </h3>
            <span className="text-xs tabular-nums" style={{ color: 'var(--kb-ink-3)' }}>
              {leaderboard.length} fans
            </span>
          </div>

          {leaderboard.length === 0 ? (
            <p className="border-b py-10 text-center text-xs" style={{ borderColor: 'var(--kb-rule)', color: 'var(--kb-ink-3)' }}>
              No predictions scored yet — be the first on the board.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead
                  className="border-b text-[10px] font-bold uppercase tracking-[0.1em]"
                  style={{ borderColor: 'var(--kb-rule)', color: 'var(--kb-ink-3)' }}
                >
                  <tr>
                    <th className="py-2.5 pr-3">Rank</th>
                    <th className="py-2.5 pr-3">Fan</th>
                    <th className="px-2 py-2.5 text-right">Exact</th>
                    <th className="px-2 py-2.5 text-right">Close</th>
                    <th className="py-2.5 pl-2 text-right">Pts</th>
                  </tr>
                </thead>
                <tbody>
                  {leaderboard.map((entry) => {
                    const isMe = user && String(user.id) === String(entry.userId);
                    return (
                      <tr
                        key={entry.userId}
                        className="border-b"
                        style={{
                          borderColor: 'var(--kb-rule)',
                          backgroundColor: isMe ? 'var(--kb-brand-soft)' : 'transparent'
                        }}
                      >
                        <td className="py-2.5 pr-3 font-display font-extrabold tabular-nums">
                          <span
                            className="inline-flex h-6 w-6 items-center justify-center rounded-sm text-[11px]"
                            style={{
                              backgroundColor:
                                entry.rank === 1
                                  ? 'var(--kb-gold-solid)'
                                  : entry.rank <= 3
                                    ? 'var(--kb-tint)'
                                    : 'transparent',
                              color: entry.rank === 1 ? '#ffffff' : 'var(--kb-ink)'
                            }}
                          >
                            {entry.rank}
                          </span>
                        </td>
                        <td className="py-2.5 pr-3 font-semibold" style={{ color: 'var(--kb-ink)' }}>
                          {entry.name}
                          {isMe && (
                            <span className="ml-1.5 text-[10px] font-bold uppercase" style={{ color: 'var(--kb-brand-ink)' }}>
                              You
                            </span>
                          )}
                        </td>
                        <td className="px-2 py-2.5 text-right tabular-nums" style={{ color: 'var(--kb-ink-2)' }}>
                          {entry.correctPredictions}
                        </td>
                        <td className="px-2 py-2.5 text-right tabular-nums" style={{ color: 'var(--kb-ink-2)' }}>
                          {entry.adjacentPredictions}
                        </td>
                        <td className="py-2.5 pl-2 text-right font-display text-sm font-extrabold tabular-nums" style={{ color: 'var(--kb-brand-ink)' }}>
                          {entry.totalPoints}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Personal Picks History */}
        <section>
          <h3
            className="mb-2 border-b-2 pb-1.5 font-display text-sm font-extrabold uppercase tracking-wider"
            style={{ borderColor: 'var(--kb-ink)', color: 'var(--kb-ink)' }}
          >
            Your Picks
          </h3>
          {!user ? (
            <p className="border-b py-10 text-xs" style={{ borderColor: 'var(--kb-rule)', color: 'var(--kb-ink-3)' }}>
              Sign in to track your predictions and points history.
            </p>
          ) : myPredictions.length === 0 ? (
            <p className="border-b py-10 text-xs" style={{ borderColor: 'var(--kb-rule)', color: 'var(--kb-ink-3)' }}>
              You haven&apos;t locked any predictions yet.
            </p>
          ) : (
            <ul>
              {myPredictions.slice(0, 10).map((p) => (
                <li
                  key={p.id}
                  className="flex items-center justify-between border-b py-2.5 text-xs"
                  style={{ borderColor: 'var(--kb-rule)' }}
                >
                  <div>
                    <span className="font-bold tabular-nums" style={{ color: 'var(--kb-ink)' }}>
                      Inn {p.innings} · Ov {p.over}
                    </span>
                    <span className="ml-2 font-medium" style={{ color: 'var(--kb-ink-2)' }}>
                      Pick: {p.bucket}
                    </span>
                  </div>
                  {p.status === 'scored' ? (
                    <div className="flex items-center gap-2.5 tabular-nums">
                      <span className="text-[11px]" style={{ color: 'var(--kb-ink-3)' }}>
                        Actual {p.actualRuns}
                      </span>
                      <span
                        className="rounded-sm px-1.5 py-0.5 text-[11px] font-bold"
                        style={
                          p.points === 10
                            ? { backgroundColor: 'var(--kb-brand-soft)', color: 'var(--kb-brand-ink)' }
                            : p.points === 3
                              ? { backgroundColor: 'var(--kb-gold-soft)', color: 'var(--kb-gold)' }
                              : { backgroundColor: 'var(--kb-tint)', color: 'var(--kb-ink-3)' }
                        }
                      >
                        +{p.points}
                      </span>
                    </div>
                  ) : (
                    <span className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--kb-gold)' }}>
                      Pending
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
