import { Flame, Trophy, Clock, WifiOff } from 'lucide-react';

function getBallBadgeStyle(token = '') {
  if (token.startsWith('W') && token !== 'Wd') {
    return 'bg-rose-500 text-white border-rose-400/50';
  }
  if (token === '6') {
    return 'bg-amber-500 text-slate-950 border-amber-300/60';
  }
  if (token === '4') {
    return 'bg-emerald-500 text-slate-950 border-emerald-300/60';
  }
  if (token.includes('Wd') || token.includes('Nb')) {
    return 'bg-indigo-500/30 text-indigo-200 border-indigo-400/40';
  }
  if (token === '0') {
    return 'bg-slate-800 text-slate-400 border-slate-700';
  }
  return 'bg-slate-700/80 text-slate-100 border-slate-600/80';
}

export function ScoreHero({ scoreboard, cachedOffline, isLoading }) {
  if (isLoading && !scoreboard) {
    return (
      <section className="rounded-2xl border border-slate-800 bg-[#0e1726] p-4 sm:p-5">
        <div className="animate-pulse space-y-3">
          <div className="h-3 w-32 rounded bg-slate-800" />
          <div className="flex items-end justify-between">
            <div className="h-10 w-44 rounded bg-slate-800" />
            <div className="h-6 w-20 rounded bg-slate-800" />
          </div>
          <div className="flex gap-2">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="h-7 w-7 rounded-full bg-slate-800" />
            ))}
          </div>
        </div>
      </section>
    );
  }

  if (!scoreboard) return null;

  const isCompleted = scoreboard.status === 'completed';
  const isBreak = scoreboard.status === 'innings_break';
  const isPaused = scoreboard.status === 'paused';

  const statusText = isCompleted
    ? 'FINAL'
    : isBreak
      ? 'INNINGS BREAK'
      : isPaused
        ? 'PAUSED'
        : `INN ${scoreboard.currentInnings} • LIVE`;

  const inn1 = scoreboard.innings?.[0];
  const inn2 = scoreboard.innings?.[1];

  return (
    <section
      aria-label="Live Match Scoreboard"
      className="relative overflow-hidden rounded-2xl border border-slate-800/90 bg-gradient-to-br from-[#101c30] via-[#0c1626] to-[#0a1220] p-4 shadow-xl shadow-black/30 sm:p-5"
    >
      {/* Ambient pitch glow */}
      <div className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-emerald-500/10 blur-3xl" />

      {/* Offline cache banner */}
      {cachedOffline && (
        <div className="mb-3 flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs text-amber-200">
          <WifiOff className="h-3.5 w-3.5 shrink-0" />
          <span>Showing last cached scorecard while offline.</span>
        </div>
      )}

      {/* Top metadata row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
              isCompleted
                ? 'bg-emerald-500/20 text-emerald-300'
                : isBreak || isPaused
                  ? 'bg-amber-500/20 text-amber-300'
                  : 'bg-rose-500/20 text-rose-300'
            }`}
          >
            {!isCompleted && !isBreak && !isPaused && (
              <span className="h-1.5 w-1.5 rounded-full bg-rose-400 animate-pulse" />
            )}
            {statusText}
          </span>
          <span className="truncate text-xs font-medium text-slate-400">
            {scoreboard.shortTitle || scoreboard.title}
          </span>
        </div>

        <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
          <Clock className="h-3 w-3" />
          <span>{scoreboard.oversPerInnings} ov</span>
        </span>
      </div>

      {/* Main score display (accessible live region) */}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="mt-3 flex flex-wrap items-end justify-between gap-3"
      >
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
            {scoreboard.battingTeam}
            <span className="ml-2 font-normal normal-case text-slate-400">
              vs {scoreboard.bowlingTeam}
            </span>
          </p>
          <div className="mt-0.5 flex items-baseline gap-2.5">
            <span className="text-4xl font-extrabold tracking-tight text-white tabular-nums sm:text-5xl">
              {scoreboard.runs}/{scoreboard.wickets}
            </span>
            <span className="text-base font-semibold text-slate-300 tabular-nums sm:text-lg">
              ({scoreboard.overs})
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="rounded-xl border border-slate-700/70 bg-slate-900/70 px-3 py-1.5 text-center">
            <p className="text-[10px] font-medium uppercase tracking-wider text-slate-400">CRR</p>
            <p className="text-sm font-bold text-white tabular-nums">{scoreboard.runRate.toFixed(2)}</p>
          </div>
          {scoreboard.requiredRunRate !== null && !isCompleted && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-center">
              <p className="text-[10px] font-medium uppercase tracking-wider text-amber-300">RRR</p>
              <p className="text-sm font-bold text-amber-200 tabular-nums">
                {scoreboard.requiredRunRate.toFixed(2)}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Match status / target / result strip */}
      {(scoreboard.result || (scoreboard.target !== null && scoreboard.runsNeeded !== null)) && (
        <div className="mt-3 flex items-center gap-2 rounded-xl border border-slate-700/60 bg-slate-900/60 px-3 py-2 text-xs font-medium">
          {scoreboard.result ? (
            <>
              <Trophy className="h-4 w-4 shrink-0 text-amber-400" />
              <span className="text-amber-200">{scoreboard.result}</span>
            </>
          ) : (
            <>
              <Flame className="h-4 w-4 shrink-0 text-emerald-400" />
              <span className="text-slate-200">
                Target <strong className="text-white">{scoreboard.target}</strong> • Need{' '}
                <strong className="text-emerald-300">{scoreboard.runsNeeded}</strong> runs from{' '}
                <strong className="text-white">{scoreboard.ballsRemaining}</strong> balls
              </span>
            </>
          )}
        </div>
      )}

      {/* Dual innings compact summary when 2nd innings is active */}
      {inn2 && (
        <div className="mt-2.5 flex flex-wrap gap-3 text-[11px] text-slate-400">
          <span>
            {inn1.battingTeamShort}:{' '}
            <strong className="text-slate-200 tabular-nums">
              {inn1.runs}/{inn1.wickets} ({inn1.overs})
            </strong>
          </span>
          <span>
            {inn2.battingTeamShort}:{' '}
            <strong className="text-slate-200 tabular-nums">
              {inn2.runs}/{inn2.wickets} ({inn2.overs})
            </strong>
          </span>
        </div>
      )}

      {/* Last 6 balls + Key performers */}
      <div className="mt-4 flex flex-col gap-3 border-t border-slate-800/80 pt-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
          <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Recent
          </span>
          {scoreboard.lastSixBalls?.length ? (
            <div className="flex items-center gap-1.5">
              {scoreboard.lastSixBalls.map((b) => (
                <span
                  key={b.seq}
                  title={`Over ${b.overDisplay}`}
                  className={`inline-flex h-7 min-w-7 items-center justify-center rounded-full border px-1.5 text-[11px] font-bold tabular-nums ${getBallBadgeStyle(
                    b.token
                  )}`}
                >
                  {b.token}
                </span>
              ))}
            </div>
          ) : (
            <span className="text-xs text-slate-500">Waiting for first ball…</span>
          )}
        </div>

        {(scoreboard.topBatter || scoreboard.bestBowler) && (
          <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-300">
            {scoreboard.topBatter && (
              <span className="truncate">
                <span className="text-slate-500">Bat:</span>{' '}
                <strong className="text-white">{scoreboard.topBatter.name}</strong>{' '}
                <span className="tabular-nums text-emerald-300">
                  {scoreboard.topBatter.runs}({scoreboard.topBatter.balls})
                </span>
              </span>
            )}
            {scoreboard.bestBowler && (
              <span className="truncate">
                <span className="text-slate-500">Bowl:</span>{' '}
                <strong className="text-white">{scoreboard.bestBowler.name}</strong>{' '}
                <span className="tabular-nums text-amber-300">
                  {scoreboard.bestBowler.wickets}/{scoreboard.bestBowler.runs}
                </span>
              </span>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
