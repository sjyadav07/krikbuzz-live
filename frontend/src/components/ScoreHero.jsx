import { Flame, Trophy, Clock, WifiOff } from 'lucide-react';

function getBallBadgeStyle(token = '') {
  if (token.startsWith('W') && token !== 'Wd') {
    return {
      backgroundColor: 'var(--kb-wicket)',
      borderColor: 'var(--kb-wicket)',
      color: '#ffffff'
    };
  }
  if (token === '6') {
    return {
      backgroundColor: 'var(--kb-six)',
      borderColor: 'var(--kb-six)',
      color: '#ffffff'
    };
  }
  if (token === '4') {
    return {
      backgroundColor: 'var(--kb-four)',
      borderColor: 'var(--kb-four)',
      color: '#ffffff'
    };
  }
  if (token.includes('Wd') || token.includes('Nb')) {
    return {
      backgroundColor: 'var(--kb-info-soft)',
      borderColor: 'var(--kb-info-border)',
      color: 'var(--kb-info)'
    };
  }
  if (token === '0') {
    return {
      backgroundColor: 'var(--kb-surface-muted)',
      borderColor: 'var(--kb-border)',
      color: 'var(--kb-ink-muted)'
    };
  }
  return {
    backgroundColor: 'var(--kb-surface-elevated)',
    borderColor: 'var(--kb-border-strong)',
    color: 'var(--kb-ink)'
  };
}

export function ScoreHero({ scoreboard, cachedOffline, isLoading }) {
  if (isLoading && !scoreboard) {
    return (
      <section className="kb-card rounded-2xl p-4 sm:p-5">
        <div className="animate-pulse space-y-3">
          <div className="h-3 w-32 rounded" style={{ backgroundColor: 'var(--kb-surface-muted)' }} />
          <div className="flex items-end justify-between">
            <div className="h-10 w-44 rounded" style={{ backgroundColor: 'var(--kb-surface-muted)' }} />
            <div className="h-7 w-24 rounded" style={{ backgroundColor: 'var(--kb-surface-muted)' }} />
          </div>
          <div className="flex gap-2">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div
                key={n}
                className="h-7 w-7 rounded-full"
                style={{ backgroundColor: 'var(--kb-surface-muted)' }}
              />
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
        : `INNINGS ${scoreboard.currentInnings} • LIVE`;

  const statusStyle = isCompleted
    ? {
        backgroundColor: 'var(--kb-brand-soft)',
        color: 'var(--kb-brand-ink)',
        borderColor: 'var(--kb-brand-border)'
      }
    : isBreak || isPaused
      ? {
          backgroundColor: 'var(--kb-six-soft)',
          color: 'var(--kb-six)',
          borderColor: 'var(--kb-six-border)'
        }
      : {
          backgroundColor: 'var(--kb-wicket-soft)',
          color: 'var(--kb-wicket)',
          borderColor: 'var(--kb-wicket-border)'
        };

  const inn1 = scoreboard.innings?.[0];
  const inn2 = scoreboard.innings?.[1];
  const scoreKey = `${scoreboard.cycle ?? 1}-${scoreboard.currentInnings}-${scoreboard.runs}-${scoreboard.wickets}-${scoreboard.overs}`;

  return (
    <section
      aria-label="Live Match Scoreboard"
      className="kb-card overflow-hidden rounded-2xl"
    >
      {/* Subtle broadcast accent strip along top edge */}
      <div
        className="h-1 w-full"
        style={{
          backgroundColor: isCompleted
            ? 'var(--kb-brand)'
            : isBreak || isPaused
              ? 'var(--kb-six)'
              : 'var(--kb-brand)'
        }}
      />

      <div className="p-4 sm:p-5">
        {cachedOffline && (
          <div
            className="mb-3 flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-medium"
            style={{
              backgroundColor: 'var(--kb-six-soft)',
              borderColor: 'var(--kb-six-border)',
              color: 'var(--kb-six)'
            }}
          >
            <WifiOff className="h-3.5 w-3.5 shrink-0" />
            <span>Showing last cached scorecard while offline.</span>
          </div>
        )}

        {/* Match header row */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <span
              className="inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider"
              style={statusStyle}
            >
              {!isCompleted && !isBreak && !isPaused && (
                <span
                  className="h-1.5 w-1.5 rounded-full animate-pulse"
                  style={{ backgroundColor: 'var(--kb-wicket)' }}
                />
              )}
              {statusText}
            </span>
            <span
              className="truncate text-xs font-semibold"
              style={{ color: 'var(--kb-ink-secondary)' }}
            >
              {scoreboard.shortTitle || scoreboard.title}
            </span>
          </div>

          <span
            className="inline-flex items-center gap-1 text-[11px] font-medium"
            style={{ color: 'var(--kb-ink-muted)' }}
          >
            <Clock className="h-3 w-3" />
            <span>{scoreboard.oversPerInnings} ov</span>
          </span>
        </div>

        {/* Main score display (accessible live region with tick animation) */}
        <div
          aria-live="polite"
          aria-atomic="true"
          className="mt-3.5 flex flex-wrap items-end justify-between gap-4"
        >
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span
                className="text-xs font-bold uppercase tracking-wider"
                style={{ color: 'var(--kb-brand-ink)' }}
              >
                {scoreboard.battingTeam}
              </span>
              <span className="text-xs" style={{ color: 'var(--kb-ink-muted)' }}>
                vs {scoreboard.bowlingTeam}
              </span>
            </div>

            <div className="mt-1 flex items-baseline gap-2.5">
              <span
                key={scoreKey}
                className="animate-score-tick text-4xl font-extrabold tracking-tight tabular-nums sm:text-5xl"
                style={{ color: 'var(--kb-ink)' }}
              >
                {scoreboard.runs}/{scoreboard.wickets}
              </span>
              <span
                className="text-base font-semibold tabular-nums sm:text-lg"
                style={{ color: 'var(--kb-ink-muted)' }}
              >
                ({scoreboard.overs})
              </span>
            </div>
          </div>

          {/* CRR / RRR blocks */}
          <div className="flex items-center gap-2">
            <div
              className="rounded-xl border px-3.5 py-2 text-center"
              style={{
                backgroundColor: 'var(--kb-surface-elevated)',
                borderColor: 'var(--kb-border)'
              }}
            >
              <p
                className="text-[10px] font-semibold uppercase tracking-wider"
                style={{ color: 'var(--kb-ink-muted)' }}
              >
                CRR
              </p>
              <p
                className="mt-0.5 text-sm font-bold tabular-nums"
                style={{ color: 'var(--kb-ink)' }}
              >
                {scoreboard.runRate.toFixed(2)}
              </p>
            </div>
            {scoreboard.requiredRunRate !== null && !isCompleted && (
              <div
                className="rounded-xl border px-3.5 py-2 text-center"
                style={{
                  backgroundColor: 'var(--kb-six-soft)',
                  borderColor: 'var(--kb-six-border)'
                }}
              >
                <p
                  className="text-[10px] font-semibold uppercase tracking-wider"
                  style={{ color: 'var(--kb-six)' }}
                >
                  RRR
                </p>
                <p
                  className="mt-0.5 text-sm font-bold tabular-nums"
                  style={{ color: 'var(--kb-six)' }}
                >
                  {scoreboard.requiredRunRate.toFixed(2)}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Target / Result bar */}
        {(scoreboard.result || (scoreboard.target !== null && scoreboard.runsNeeded !== null)) && (
          <div
            className="mt-3.5 flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium"
            style={{
              backgroundColor: scoreboard.result ? 'var(--kb-brand-soft)' : 'var(--kb-surface-elevated)',
              borderColor: scoreboard.result ? 'var(--kb-brand-border)' : 'var(--kb-border)',
              color: scoreboard.result ? 'var(--kb-brand-ink)' : 'var(--kb-ink-secondary)'
            }}
          >
            {scoreboard.result ? (
              <>
                <Trophy className="h-4 w-4 shrink-0" />
                <span className="font-semibold">{scoreboard.result}</span>
              </>
            ) : (
              <>
                <Flame className="h-4 w-4 shrink-0" style={{ color: 'var(--kb-brand)' }} />
                <span>
                  Target <strong style={{ color: 'var(--kb-ink)' }}>{scoreboard.target}</strong> • Need{' '}
                  <strong style={{ color: 'var(--kb-brand-ink)' }}>{scoreboard.runsNeeded}</strong> runs from{' '}
                  <strong style={{ color: 'var(--kb-ink)' }}>{scoreboard.ballsRemaining}</strong> balls
                </span>
              </>
            )}
          </div>
        )}

        {/* Dual innings summary line */}
        {inn2 && (
          <div
            className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-[11px]"
            style={{ color: 'var(--kb-ink-muted)' }}
          >
            <span>
              {inn1.battingTeamShort}:{' '}
              <strong className="tabular-nums" style={{ color: 'var(--kb-ink-secondary)' }}>
                {inn1.runs}/{inn1.wickets} ({inn1.overs})
              </strong>
            </span>
            <span>
              {inn2.battingTeamShort}:{' '}
              <strong className="tabular-nums" style={{ color: 'var(--kb-ink-secondary)' }}>
                {inn2.runs}/{inn2.wickets} ({inn2.overs})
              </strong>
            </span>
          </div>
        )}

        {/* Footer: Recent deliveries + top performers */}
        <div
          className="mt-4 flex flex-col gap-3 border-t pt-3 sm:flex-row sm:items-center sm:justify-between"
          style={{ borderColor: 'var(--kb-border)' }}
        >
          <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
            <span
              className="shrink-0 text-[10px] font-bold uppercase tracking-wider"
              style={{ color: 'var(--kb-ink-muted)' }}
            >
              This spell
            </span>
            {scoreboard.lastSixBalls?.length ? (
              <div className="flex items-center gap-1.5">
                {scoreboard.lastSixBalls.map((b) => (
                  <span
                    key={b.seq}
                    title={`Over ${b.overDisplay}`}
                    className="animate-ball-pop inline-flex h-7 min-w-7 items-center justify-center rounded-full border px-1.5 text-[11px] font-bold tabular-nums"
                    style={getBallBadgeStyle(b.token)}
                  >
                    {b.token}
                  </span>
                ))}
              </div>
            ) : (
              <span className="text-xs" style={{ color: 'var(--kb-ink-muted)' }}>
                Waiting for first ball…
              </span>
            )}
          </div>

          {(scoreboard.topBatter || scoreboard.bestBowler) && (
            <div
              className="flex flex-wrap items-center gap-3 text-[11px]"
              style={{ color: 'var(--kb-ink-secondary)' }}
            >
              {scoreboard.topBatter && (
                <span className="truncate">
                  <span style={{ color: 'var(--kb-ink-muted)' }}>Bat:</span>{' '}
                  <strong style={{ color: 'var(--kb-ink)' }}>{scoreboard.topBatter.name}</strong>{' '}
                  <span className="font-semibold tabular-nums" style={{ color: 'var(--kb-brand-ink)' }}>
                    {scoreboard.topBatter.runs}({scoreboard.topBatter.balls})
                  </span>
                </span>
              )}
              {scoreboard.bestBowler && (
                <span className="truncate">
                  <span style={{ color: 'var(--kb-ink-muted)' }}>Bowl:</span>{' '}
                  <strong style={{ color: 'var(--kb-ink)' }}>{scoreboard.bestBowler.name}</strong>{' '}
                  <span className="font-semibold tabular-nums" style={{ color: 'var(--kb-six)' }}>
                    {scoreboard.bestBowler.wickets}/{scoreboard.bestBowler.runs}
                  </span>
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
