import { Trophy, WifiOff } from 'lucide-react';

function oversToBalls(oversStr = '0.0') {
  const [ov, rem] = String(oversStr).split('.').map(Number);
  return (ov || 0) * 6 + (rem || 0);
}

function getTeamMonogramBg(code = '') {
  const c = String(code).toUpperCase();
  if (c === 'AUS') return { bg: '#c27c1e', fg: '#fff9eb' };
  if (c === 'IND') return { bg: '#263b4d', fg: '#f4f6f8' };
  return { bg: '#1b7a57', fg: '#f7f5ee' };
}

function getStadiumBallChip(token = '') {
  if (token.startsWith('W') && token !== 'Wd') {
    return { bg: '#c93a32', fg: '#ffffff', border: '#c93a32' };
  }
  if (token === '6') {
    return { bg: '#e0a642', fg: '#0b1914', border: '#e0a642' };
  }
  if (token === '4') {
    return { bg: '#2ea879', fg: '#091a14', border: '#2ea879' };
  }
  if (token === '0') {
    return { bg: 'transparent', fg: 'rgba(247,245,238,0.55)', border: 'rgba(247,245,238,0.18)' };
  }
  return { bg: 'rgba(247,245,238,0.12)', fg: '#f7f5ee', border: 'rgba(247,245,238,0.28)' };
}

export function MatchBroadcastBand({ scoreboard, cachedOffline, isLoading }) {
  if (isLoading && !scoreboard) {
    return (
      <section
        className="w-full"
        style={{ backgroundColor: 'var(--kb-stadium)', color: 'var(--kb-stadium-ink)' }}
      >
        <div className="mx-auto max-w-[1400px] px-4 py-10 sm:px-6 lg:px-8">
          <div className="mx-auto h-10 w-64 rounded bg-white/10" />
          <div className="mx-auto mt-4 h-4 w-48 rounded bg-white/10" />
        </div>
      </section>
    );
  }

  if (!scoreboard) return null;

  const isCompleted = scoreboard.status === 'completed';
  const isBreak = scoreboard.status === 'innings_break';
  const isPaused = scoreboard.status === 'paused';

  const statusLabel = isCompleted
    ? 'FINAL RESULT'
    : isBreak
      ? 'INNINGS BREAK'
      : isPaused
        ? 'SIMULATION PAUSED'
        : `LIVE · INNINGS ${scoreboard.currentInnings} OF 2`;

  const inn1 = scoreboard.innings?.[0];
  const inn2 = scoreboard.innings?.[1];
  const activeInnings = scoreboard.currentInnings === 2 && inn2 ? inn2 : inn1;

  // Determine left (Team 1) vs right (Team 2) consistently across both innings!
  const team1Name = inn1?.battingTeam || scoreboard.battingTeam;
  const team1Short = inn1?.battingTeamShort || scoreboard.battingTeamShort || 'IND';
  const team2Name = inn1?.bowlingTeam || scoreboard.bowlingTeam;
  const team2Short = inn1?.bowlingTeamShort || scoreboard.bowlingTeamShort || 'AUS';

  const team1Batting = scoreboard.currentInnings === 1;
  const team2Batting = scoreboard.currentInnings === 2;

  const lastBall = activeInnings?.lastBall || null;
  const notOut = (activeInnings?.batters || []).filter((b) => !b.isOut);
  const crease = lastBall
    ? notOut.filter((b) => b.name === lastBall.striker || b.name === lastBall.nonStriker).slice(0, 2)
    : [];
  const batters = crease.length > 0 ? crease : notOut.slice(-2);

  const bowler =
    (activeInnings?.bowlers || []).find((bw) => bw.name === lastBall?.bowler) ||
    activeInnings?.bowlers?.[activeInnings.bowlers.length - 1] ||
    null;

  const fow = activeInnings?.fallOfWickets || [];
  const lastFow = fow.length ? fow[fow.length - 1] : null;
  const pshipRuns = lastFow
    ? Math.max(0, (activeInnings?.runs ?? 0) - (lastFow.runs ?? 0))
    : (activeInnings?.runs ?? 0);
  const pshipBalls = lastFow
    ? Math.max(0, (activeInnings?.legalBalls ?? 0) - oversToBalls(lastFow.overs))
    : (activeInnings?.legalBalls ?? 0);

  const overBalls = activeInnings?.currentOverBalls?.length
    ? activeInnings.currentOverBalls
    : (scoreboard.lastSixBalls || []).map((b) => b.token);

  const scoreKey = `${scoreboard.cycle ?? 1}-${scoreboard.currentInnings}-${scoreboard.runs}-${scoreboard.wickets}-${scoreboard.overs}`;

  return (
    <section
      aria-label="Live Match Broadcast Header"
      className="w-full border-b"
      style={{
        backgroundColor: 'var(--kb-stadium)',
        borderColor: 'var(--kb-stadium-line)',
        color: 'var(--kb-stadium-ink)'
      }}
    >
      {cachedOffline && (
        <div
          className="border-b px-4 py-1.5 text-center text-xs font-medium"
          style={{
            backgroundColor: '#3a290c',
            borderColor: 'rgba(224,166,66,0.28)',
            color: '#f6d28b'
          }}
        >
          <span className="inline-flex items-center gap-1.5">
            <WifiOff className="h-3.5 w-3.5" />
            Offline mode — showing last saved match scorecard.
          </span>
        </div>
      )}

      {/* Full-bleed VS Confrontation Grid */}
      <div className="mx-auto max-w-[1400px] px-4 pb-5 pt-6 sm:px-6 lg:px-8 lg:pb-6 lg:pt-7">
        {/* Eyebrow status line */}
        <div className="mb-4 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center text-[10px] font-bold uppercase tracking-[0.16em]">
          <span
            style={{
              color: isCompleted
                ? '#6ee7b7'
                : isBreak || isPaused
                  ? 'var(--kb-stadium-gold)'
                  : '#f87171'
            }}
          >
            {statusLabel}
          </span>
          <span style={{ color: 'var(--kb-stadium-muted)' }}>·</span>
          <span style={{ color: 'var(--kb-stadium-muted)' }}>
            {scoreboard.oversPerInnings} Overs Match
          </span>
          <span className="hidden sm:inline" style={{ color: 'var(--kb-stadium-muted)' }}>
            · Cycle #{scoreboard.cycle ?? 1}
          </span>
        </div>

        {/* 3-Zone VS Scoreboard: Left Team | Center Equation | Right Team */}
        <div
          aria-live="polite"
          aria-atomic="true"
          className="grid grid-cols-1 items-center gap-5 md:grid-cols-[1fr_auto_1fr] md:gap-8"
        >
          {/* Team 1 (Left) */}
          <div className="flex items-center justify-between gap-4 md:justify-start">
            <div className="flex items-center gap-3.5">
              <span
                className="font-display inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-xs font-extrabold tracking-wider sm:h-14 sm:w-14 sm:text-sm"
                style={{
                  backgroundColor: getTeamMonogramBg(team1Short).bg,
                  color: getTeamMonogramBg(team1Short).fg
                }}
              >
                {team1Short}
              </span>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-display text-base font-extrabold uppercase tracking-wide text-white sm:text-lg">
                    {team1Name}
                  </h2>
                  {team1Batting && !isCompleted && (
                    <span
                      className="rounded-sm px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider"
                      style={{ backgroundColor: 'rgba(46,168,121,0.22)', color: '#6ee7b7' }}
                    >
                      Bat
                    </span>
                  )}
                </div>
                <p className="text-[11px]" style={{ color: 'var(--kb-stadium-muted)' }}>
                  1st Innings
                </p>
              </div>
            </div>

            <div className="text-right md:ml-auto">
              <p
                key={team1Batting ? scoreKey : 'inn1'}
                className={`font-display text-4xl font-extrabold leading-none tracking-tight tabular-nums sm:text-5xl ${
                  team1Batting ? 'animate-score-settle text-white' : 'text-white/75'
                }`}
              >
                {inn1 ? `${inn1.runs}/${inn1.wickets}` : '0/0'}
              </p>
              <p className="mt-1 text-xs font-medium tabular-nums" style={{ color: 'var(--kb-stadium-muted)' }}>
                {inn1 ? `${inn1.overs} ov` : '0.0 ov'}
              </p>
            </div>
          </div>

          {/* Center Situation & Stats Divider */}
          <div
            className="flex flex-col items-center justify-center border-y py-3 text-center md:min-w-[230px] md:border-x md:border-y-0 md:px-7 md:py-1"
            style={{ borderColor: 'var(--kb-stadium-line)' }}
          >
            {scoreboard.result ? (
              <div className="inline-flex items-center gap-1.5 text-sm font-bold" style={{ color: '#6ee7b7' }}>
                <Trophy className="h-4 w-4 shrink-0" />
                <span>{scoreboard.result}</span>
              </div>
            ) : scoreboard.target !== null && scoreboard.runsNeeded !== null ? (
              <p className="text-xs font-semibold tabular-nums text-white sm:text-[13px]">
                Need <span style={{ color: 'var(--kb-stadium-gold)' }}>{scoreboard.runsNeeded}</span> off{' '}
                <span>{scoreboard.ballsRemaining}</span> balls
              </p>
            ) : (
              <p className="text-xs font-semibold uppercase tracking-[0.12em]" style={{ color: 'var(--kb-stadium-gold)' }}>
                First Innings Underway
              </p>
            )}

            <div className="mt-2.5 flex items-center gap-4 text-[11px] tabular-nums">
              <span>
                <span style={{ color: 'var(--kb-stadium-muted)' }}>CRR </span>
                <strong className="font-bold text-white">{scoreboard.runRate.toFixed(2)}</strong>
              </span>
              {scoreboard.target !== null && (
                <span>
                  <span style={{ color: 'var(--kb-stadium-muted)' }}>TGT </span>
                  <strong className="font-bold text-white">{scoreboard.target}</strong>
                </span>
              )}
              {scoreboard.requiredRunRate !== null && !isCompleted && (
                <span>
                  <span style={{ color: 'var(--kb-stadium-muted)' }}>RRR </span>
                  <strong className="font-bold" style={{ color: 'var(--kb-stadium-gold)' }}>
                    {scoreboard.requiredRunRate.toFixed(2)}
                  </strong>
                </span>
              )}
            </div>
          </div>

          {/* Team 2 (Right) */}
          <div className="flex items-center justify-between gap-4 md:flex-row-reverse md:justify-start">
            <div className="flex items-center gap-3.5 md:flex-row-reverse md:text-right">
              <span
                className="font-display inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-xs font-extrabold tracking-wider sm:h-14 sm:w-14 sm:text-sm"
                style={{
                  backgroundColor: getTeamMonogramBg(team2Short).bg,
                  color: getTeamMonogramBg(team2Short).fg
                }}
              >
                {team2Short}
              </span>
              <div>
                <div className="flex items-center gap-2 md:justify-end">
                  {team2Batting && !isCompleted && (
                    <span
                      className="rounded-sm px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider"
                      style={{ backgroundColor: 'rgba(46,168,121,0.22)', color: '#6ee7b7' }}
                    >
                      Bat
                    </span>
                  )}
                  <h2 className="font-display text-base font-extrabold uppercase tracking-wide text-white sm:text-lg">
                    {team2Name}
                  </h2>
                </div>
                <p className="text-[11px]" style={{ color: 'var(--kb-stadium-muted)' }}>
                  2nd Innings
                </p>
              </div>
            </div>

            <div className="text-right md:mr-auto md:text-left">
              {inn2 ? (
                <>
                  <p
                    key={team2Batting ? scoreKey : 'inn2'}
                    className={`font-display text-4xl font-extrabold leading-none tracking-tight tabular-nums sm:text-5xl ${
                      team2Batting ? 'animate-score-settle text-white' : 'text-white/75'
                    }`}
                  >
                    {inn2.runs}/{inn2.wickets}
                  </p>
                  <p className="mt-1 text-xs font-medium tabular-nums" style={{ color: 'var(--kb-stadium-muted)' }}>
                    {inn2.overs} ov
                  </p>
                </>
              ) : (
                <p className="text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--kb-stadium-muted)' }}>
                  Yet to bat
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Integrated Broadcast Ticker Strip: Crease | Bowler | Partnership | This Over */}
      <div
        className="border-t"
        style={{
          backgroundColor: 'var(--kb-stadium-deep)',
          borderColor: 'var(--kb-stadium-line)'
        }}
      >
        <div className="mx-auto flex max-w-[1400px] flex-col gap-2.5 px-4 py-2.5 text-xs sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
          {/* Active Players & Partnership */}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 tabular-nums">
            {batters.map((b) => {
              const onStrike = lastBall?.striker === b.name;
              return (
                <span key={b.name} className="inline-flex items-center gap-1.5">
                  <span className="font-semibold text-white">
                    {b.name}
                    {onStrike && (
                      <span className="ml-0.5" style={{ color: 'var(--kb-stadium-gold)' }}>
                        *
                      </span>
                    )}
                  </span>
                  <span style={{ color: 'var(--kb-stadium-muted)' }}>
                    <strong className="text-white">{b.runs}</strong>({b.balls})
                  </span>
                </span>
              );
            })}

            {bowler && (
              <>
                <span className="hidden h-3 w-px lg:inline-block" style={{ backgroundColor: 'var(--kb-stadium-line)' }} />
                <span className="inline-flex items-center gap-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--kb-stadium-muted)' }}>
                    Bowl
                  </span>
                  <span className="font-semibold text-white">{bowler.name}</span>
                  <span style={{ color: 'var(--kb-stadium-muted)' }}>
                    {bowler.wickets}/{bowler.runs} ({bowler.overs})
                  </span>
                </span>
              </>
            )}

            <span className="hidden h-3 w-px xl:inline-block" style={{ backgroundColor: 'var(--kb-stadium-line)' }} />
            <span className="hidden items-center gap-1.5 xl:inline-flex">
              <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--kb-stadium-muted)' }}>
                P&apos;ship
              </span>
              <span className="font-semibold text-white">
                {pshipRuns} ({pshipBalls})
              </span>
            </span>
          </div>

          {/* This Over Pills */}
          <div className="flex items-center gap-2 overflow-x-auto">
            <span
              className="shrink-0 text-[10px] font-bold uppercase tracking-[0.12em]"
              style={{ color: 'var(--kb-stadium-muted)' }}
            >
              This Over
            </span>
            {overBalls.length > 0 ? (
              <div className="flex items-center gap-1">
                {overBalls.map((token, idx) => {
                  const s = getStadiumBallChip(token);
                  return (
                    <span
                      key={`${idx}-${token}`}
                      className="inline-flex h-6 min-w-6 items-center justify-center rounded-full border px-1.5 text-[11px] font-bold tabular-nums"
                      style={{
                        backgroundColor: s.bg,
                        color: s.fg,
                        borderColor: s.border
                      }}
                    >
                      {token}
                    </span>
                  );
                })}
              </div>
            ) : (
              <span className="text-[11px]" style={{ color: 'var(--kb-stadium-muted)' }}>
                —
              </span>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
