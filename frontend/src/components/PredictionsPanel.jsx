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

  // Compute the next upcoming unlocked over cleanly
  const innings = scoreboard?.currentInnings || 1;
  const maxOvers = scoreboard?.oversPerInnings || 5;
  const currentOver = scoreboard?.currentOver || 1;
  const ballInOver = scoreboard?.ballInOver || 0;

  // If the current over has already started (or has balls), target the NEXT over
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
      {/* Prediction Card */}
      <section className="rounded-2xl border border-slate-800 bg-[#0e1726] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Target className="h-5 w-5 text-emerald-400" />
            <div>
              <h2 className="text-sm font-bold text-white">Predict the Next Over</h2>
              <p className="text-[11px] text-slate-400">
                10 pts exact • 3 pts adjacent • Locks as soon as the over starts
              </p>
            </div>
          </div>

          {canPredict && (
            <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-300">
              Inn {targetInnings} • Over {targetOver}
            </span>
          )}
        </div>

        {!canPredict ? (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/60 px-3.5 py-3 text-xs text-slate-400">
            <Lock className="h-4 w-4 shrink-0 text-amber-400" />
            <span>
              {scoreboard?.status === 'completed'
                ? 'Match complete — predictions open again on the next cycle!'
                : 'Final over is underway — all overs for this innings are locked.'}
            </span>
          </div>
        ) : alreadyPredicted ? (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-3 text-xs text-emerald-200">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            <span>
              Your prediction for <strong>Innings {targetInnings}, Over {targetOver}</strong> is locked in! Points update automatically after the over finishes.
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
                    className={`rounded-xl border px-2 py-3 text-center transition ${
                      active
                        ? 'border-emerald-400 bg-emerald-500/20 text-white shadow-sm'
                        : 'border-slate-700/80 bg-slate-900/70 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <p className="text-sm font-extrabold tabular-nums">{b.label}</p>
                    <p className="mt-0.5 text-[10px] text-slate-400">{b.hint}</p>
                  </button>
                );
              })}
            </div>

            {error && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                {error}
              </div>
            )}

            <button
              type="button"
              disabled={submitting}
              onClick={handleSubmit}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-2.5 text-xs font-bold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-60 sm:text-sm"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>
                {user
                  ? `Lock In "${selectedBucket}" for Over ${targetOver}`
                  : 'Sign In to Submit Prediction'}
              </span>
            </button>
          </div>
        )}

        {/* My summary strip */}
        {user && (
          <div className="mt-4 grid grid-cols-3 gap-2 border-t border-slate-800/80 pt-3 text-center">
            <div className="rounded-xl bg-slate-900/60 py-2">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">Points</p>
              <p className="text-base font-extrabold text-emerald-300 tabular-nums">
                {mySummary?.totalPoints ?? 0}
              </p>
            </div>
            <div className="rounded-xl bg-slate-900/60 py-2">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">Exact</p>
              <p className="text-base font-extrabold text-white tabular-nums">
                {mySummary?.correctCount ?? 0}
              </p>
            </div>
            <div className="rounded-xl bg-slate-900/60 py-2">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">Pending</p>
              <p className="text-base font-extrabold text-amber-300 tabular-nums">
                {mySummary?.pendingCount ?? 0}
              </p>
            </div>
          </div>
        )}
      </section>

      {/* My Recent Predictions */}
      {user && myPredictions.length > 0 && (
        <section className="rounded-2xl border border-slate-800 bg-[#0e1726] p-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
            My Predictions
          </h3>
          <div className="mt-2.5 divide-y divide-slate-800/70">
            {myPredictions.slice(0, 8).map((p) => (
              <div key={p.id} className="flex items-center justify-between py-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-slate-200">
                    Inn {p.innings} • Ov {p.over}
                  </span>
                  <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[11px] font-bold text-slate-200">
                    {p.bucket}
                  </span>
                </div>
                {p.status === 'scored' ? (
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-slate-400">
                      Actual: {p.actualRuns} ({p.actualBucket})
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                        p.points === 10
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : p.points === 3
                            ? 'bg-amber-500/20 text-amber-300'
                            : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      +{p.points}
                    </span>
                  </div>
                ) : (
                  <span className="rounded-full bg-sky-500/15 px-2 py-0.5 text-[10px] font-semibold text-sky-300">
                    Pending
                  </span>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Live Leaderboard */}
      <section className="rounded-2xl border border-slate-800 bg-[#0e1726] p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Trophy className="h-4 w-4 text-amber-400" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200">
              Live Fan Leaderboard
            </h3>
          </div>
          <span className="text-[11px] text-slate-400">{leaderboard.length} ranked</span>
        </div>

        {leaderboard.length === 0 ? (
          <p className="py-8 text-center text-xs text-slate-500">
            No predictions scored yet — be the first fan on the board!
          </p>
        ) : (
          <div className="mt-3 divide-y divide-slate-800/70">
            {leaderboard.map((entry) => {
              const isMe = user && String(user.id) === String(entry.userId);
              return (
                <div
                  key={entry.userId}
                  className={`flex items-center justify-between gap-2 py-2.5 text-xs ${
                    isMe ? 'rounded-lg bg-emerald-500/10 px-2' : ''
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold tabular-nums ${
                        entry.rank === 1
                          ? 'bg-amber-500 text-slate-950'
                          : entry.rank === 2
                            ? 'bg-slate-300 text-slate-950'
                            : entry.rank === 3
                              ? 'bg-amber-700 text-white'
                              : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {entry.rank}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-white">
                        {entry.name} {isMe && <span className="text-emerald-300">(You)</span>}
                      </p>
                      <p className="text-[10px] text-slate-400">
                        {entry.correctPredictions} exact • {entry.adjacentPredictions} close
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 text-sm font-extrabold text-emerald-300 tabular-nums">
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
