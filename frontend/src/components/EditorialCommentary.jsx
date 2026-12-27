import { useState } from 'react';
import { Award, ChevronDown, ChevronUp, ArrowRight, Trophy } from 'lucide-react';
import { OverSparkline, TeamComparisonChart } from './OverProgressionChart.jsx';

const INITIAL_VISIBLE_BALLS = 4;

function getBallMarker(ball) {
  if (ball.isWicket) {
    return { text: 'W', bg: 'var(--kb-out-solid)', fg: '#ffffff', border: 'var(--kb-out-solid)' };
  }
  if (ball.isSix) {
    return { text: '6', bg: 'var(--kb-gold-solid)', fg: '#ffffff', border: 'var(--kb-gold-solid)' };
  }
  if (ball.isFour) {
    return { text: '4', bg: 'var(--kb-brand)', fg: '#ffffff', border: 'var(--kb-brand)' };
  }
  if (ball.extraType === 'wide') {
    return {
      text: ball.totalRuns > 1 ? `${ball.totalRuns}Wd` : 'Wd',
      bg: 'var(--kb-tint-soft)',
      fg: 'var(--kb-ink-2)',
      border: 'var(--kb-rule-strong)'
    };
  }
  if (ball.extraType === 'noball') {
    return {
      text: ball.totalRuns > 1 ? `${ball.totalRuns}Nb` : 'Nb',
      bg: 'var(--kb-tint-soft)',
      fg: 'var(--kb-ink-2)',
      border: 'var(--kb-rule-strong)'
    };
  }
  if (ball.extraType === 'bye' || ball.extraType === 'legbye') {
    const s = ball.extraType === 'bye' ? 'B' : 'Lb';
    return {
      text: `${ball.totalRuns}${s}`,
      bg: 'var(--kb-tint-soft)',
      fg: 'var(--kb-ink-2)',
      border: 'var(--kb-rule-strong)'
    };
  }
  if (ball.totalRuns === 0) {
    return {
      text: '•',
      bg: 'transparent',
      fg: 'var(--kb-ink-3)',
      border: 'var(--kb-rule-strong)'
    };
  }
  return {
    text: String(ball.totalRuns),
    bg: 'var(--kb-paper)',
    fg: 'var(--kb-ink)',
    border: 'var(--kb-rule-strong)'
  };
}

function DeliveryRow({ ball, isLatest = false }) {
  const marker = getBallMarker(ball);
  const isEventHighlight = ball.isWicket || ball.isSix || ball.isFour;

  return (
    <li
      className={`flex items-start gap-3.5 border-b py-3 last:border-b-0 ${
        isLatest ? 'animate-reveal' : ''
      }`}
      style={{
        borderColor: 'var(--kb-rule)',
        backgroundColor: ball.isWicket ? 'var(--kb-out-soft)' : 'transparent',
        paddingLeft: ball.isWicket ? '0.65rem' : undefined,
        paddingRight: ball.isWicket ? '0.65rem' : undefined
      }}
    >
      <div className="flex w-10 shrink-0 items-center justify-between gap-1 pt-0.5 sm:w-[74px] sm:justify-start sm:gap-2.5">
        <span
          className="hidden text-xs font-medium tabular-nums sm:inline"
          style={{ color: 'var(--kb-ink-3)' }}
        >
          {ball.overDisplay}
        </span>
        <span
          className="font-display inline-flex h-6 min-w-6 items-center justify-center rounded-sm border px-1 text-[11px] font-bold tabular-nums"
          style={{
            backgroundColor: marker.bg,
            color: marker.fg,
            borderColor: marker.border
          }}
        >
          {marker.text}
        </span>
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
          <span className="font-semibold tabular-nums sm:hidden" style={{ color: 'var(--kb-ink-3)' }}>
            {ball.overDisplay}
          </span>
          <span className="font-semibold" style={{ color: 'var(--kb-ink)' }}>
            {ball.bowler} to {ball.striker}
          </span>
          {ball.commentaryStatus === 'ai' && (
            <span
              className="text-[9px] font-bold uppercase tracking-wider"
              style={{ color: 'var(--kb-brand-ink)' }}
            >
              AI
            </span>
          )}
          {isEventHighlight && (
            <span
              className="ml-auto text-[10px] font-bold uppercase tracking-wider"
              style={{
                color: ball.isWicket
                  ? 'var(--kb-out)'
                  : ball.isSix
                    ? 'var(--kb-gold)'
                    : 'var(--kb-brand-ink)'
              }}
            >
              {ball.isWicket ? 'Wicket' : ball.isSix ? 'Six' : 'Four'}
            </span>
          )}
        </div>
        <p className="mt-0.5 text-[13px] leading-relaxed" style={{ color: 'var(--kb-ink-2)' }}>
          {ball.commentary || 'Updating commentary…'}
        </p>
      </div>
    </li>
  );
}

export function EditorialCommentary({
  balls,
  scoreboard,
  summaries,
  leaderboard,
  onJumpToPredict
}) {
  const [expanded, setExpanded] = useState(false);

  const activeCycleBalls = scoreboard
    ? balls.filter((b) => (b.cycle ?? scoreboard.cycle) === scoreboard.cycle)
    : balls;

  const sortedDesc = [...activeCycleBalls].sort((a, b) => b.seq - a.seq);
  const latestBalls = sortedDesc.slice(0, INITIAL_VISIBLE_BALLS);
  const earlierBalls = sortedDesc.slice(INITIAL_VISIBLE_BALLS, 80);

  const keyMoments = sortedDesc
    .filter((b) => b.isWicket || b.isSix || b.isFour)
    .slice(0, 6);

  const inningsList = scoreboard?.innings || [];
  const activeInnings = inningsList[inningsList.length - 1];
  const mergedSummaries =
    summaries?.length > 0 ? summaries : scoreboard?.inningsSummaries || [];
  const topThree = (leaderboard || []).slice(0, 3);

  return (
    <div className="grid grid-cols-1 gap-8 xl:grid-cols-[240px_minmax(0,1fr)]">
      {/* LEFT EDITORIAL RAIL */}
      <aside className="hidden space-y-7 xl:block">
        <div>
          <h3
            className="mb-3 border-b pb-2 text-[10px] font-bold uppercase tracking-[0.14em]"
            style={{ borderColor: 'var(--kb-rule)', color: 'var(--kb-ink-3)' }}
          >
            Run Progression
          </h3>
          <OverSparkline runsPerOver={activeInnings?.runsPerOver || []} />
        </div>

        <div>
          <h3
            className="mb-3 border-b pb-2 text-[10px] font-bold uppercase tracking-[0.14em]"
            style={{ borderColor: 'var(--kb-rule)', color: 'var(--kb-ink-3)' }}
          >
            Key Moments
          </h3>
          {keyMoments.length === 0 ? (
            <p className="text-xs leading-relaxed" style={{ color: 'var(--kb-ink-3)' }}>
              Wickets, fours, and sixes appear here as play unfolds.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {keyMoments.map((m) => (
                <li key={m.seq} className="flex items-start gap-2.5 text-xs">
                  <span
                    className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-sm text-[10px] font-bold text-white"
                    style={{
                      backgroundColor: m.isWicket
                        ? 'var(--kb-out-solid)'
                        : m.isSix
                          ? 'var(--kb-gold-solid)'
                          : 'var(--kb-brand)'
                    }}
                  >
                    {m.isWicket ? 'W' : m.isSix ? '6' : '4'}
                  </span>
                  <div className="min-w-0 leading-snug">
                    <span className="font-semibold tabular-nums" style={{ color: 'var(--kb-ink)' }}>
                      {m.overDisplay}
                    </span>{' '}
                    <span style={{ color: 'var(--kb-ink-2)' }}>
                      {m.isWicket
                        ? `${m.dismissedPlayer || m.striker} out (${m.wicketType})`
                        : m.isSix
                          ? `${m.striker} six off ${m.bowler}`
                          : `${m.striker} four off ${m.bowler}`}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <div
            className="mb-3 flex items-center justify-between border-b pb-2"
            style={{ borderColor: 'var(--kb-rule)' }}
          >
            <h3
              className="text-[10px] font-bold uppercase tracking-[0.14em]"
              style={{ color: 'var(--kb-ink-3)' }}
            >
              Top Predictors
            </h3>
            <button
              type="button"
              onClick={onJumpToPredict}
              className="inline-flex items-center gap-0.5 text-[10px] font-bold uppercase tracking-wider"
              style={{ color: 'var(--kb-brand-ink)' }}
            >
              Play <ArrowRight className="h-3 w-3" strokeWidth={1.65} />
            </button>
          </div>

          {topThree.length === 0 ? (
            <p className="text-xs" style={{ color: 'var(--kb-ink-3)' }}>
              No scored picks yet.
            </p>
          ) : (
            <ul className="space-y-2">
              {topThree.map((entry) => (
                <li key={entry.userId} className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className="font-display inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-sm text-[10px] font-bold tabular-nums"
                      style={{
                        backgroundColor: entry.rank === 1 ? 'var(--kb-gold-solid)' : 'var(--kb-tint)',
                        color: entry.rank === 1 ? '#ffffff' : 'var(--kb-ink-2)'
                      }}
                    >
                      {entry.rank}
                    </span>
                    <span className="truncate font-semibold" style={{ color: 'var(--kb-ink)' }}>
                      {entry.name}
                    </span>
                  </div>
                  <span className="font-display font-bold tabular-nums" style={{ color: 'var(--kb-brand-ink)' }}>
                    {entry.totalPoints}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>

      {/* CENTER EDITORIAL COLUMN */}
      <div className="min-w-0 space-y-8">
        {/* Innings Summary Callouts */}
        {mergedSummaries.length > 0 && (
          <div className="space-y-4">
            {mergedSummaries.map((sum) => (
              <div
                key={`${sum.innings}-${sum.overs}`}
                className="border-l-2 py-1 pl-4"
                style={{ borderColor: 'var(--kb-brand)' }}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <Award className="h-4 w-4" strokeWidth={1.65} style={{ color: 'var(--kb-brand-ink)' }} />
                  <h3 className="font-display text-sm font-bold" style={{ color: 'var(--kb-ink)' }}>
                    Innings {sum.innings} Summary · {sum.battingTeam} {sum.runs}/{sum.wickets} ({sum.overs})
                  </h3>
                  <span
                    className="text-[10px] font-semibold uppercase tracking-wider"
                    style={{ color: 'var(--kb-ink-3)' }}
                  >
                    {sum.source === 'ai' ? 'AI' : 'Stats'}
                  </span>
                </div>
                <ul className="mt-2 space-y-1 text-[13px] leading-relaxed" style={{ color: 'var(--kb-ink-2)' }}>
                  {(sum.highlights || []).map((line, i) => (
                    <li key={i}>
                      <span className="mr-2 font-semibold tabular-nums" style={{ color: 'var(--kb-brand-ink)' }}>
                        {i + 1}.
                      </span>
                      {line}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}

        {/* COMPACT, EXPANDABLE COMMENTARY SECTION */}
        <section>
          <div
            className="mb-1 flex items-baseline justify-between border-b-2 pb-2"
            style={{ borderColor: 'var(--kb-ink)' }}
          >
            <h3 className="font-display text-lg font-extrabold tracking-tight" style={{ color: 'var(--kb-ink)' }}>
              Latest Commentary
            </h3>
            <span className="text-[11px] font-medium tabular-nums" style={{ color: 'var(--kb-ink-3)' }}>
              {sortedDesc.length} {sortedDesc.length === 1 ? 'delivery' : 'deliveries'}
            </span>
          </div>

          {latestBalls.length === 0 ? (
            <div className="border-b py-12 text-center" style={{ borderColor: 'var(--kb-rule)' }}>
              <Trophy className="mx-auto h-5 w-5 opacity-35" strokeWidth={1.65} style={{ color: 'var(--kb-ink-3)' }} />
              <p className="font-display mt-2.5 text-sm font-bold" style={{ color: 'var(--kb-ink)' }}>
                Awaiting the first delivery
              </p>
              <p className="mt-1 text-xs" style={{ color: 'var(--kb-ink-3)' }}>
                Live ball-by-ball updates stream here automatically.
              </p>
            </div>
          ) : (
            <div>
              {/* Always-visible latest 4 entries */}
              <ul>
                {latestBalls.map((ball, idx) => (
                  <DeliveryRow key={ball.seq} ball={ball} isLatest={idx === 0} />
                ))}
              </ul>

              {/* Smoothly collapsible earlier entries */}
              {earlierBalls.length > 0 && (
                <>
                  <div className="kb-collapse" data-open={expanded ? 'true' : 'false'}>
                    <div>
                      <ul className="border-t" style={{ borderColor: 'var(--kb-rule)' }}>
                        {earlierBalls.map((ball) => (
                          <DeliveryRow key={ball.seq} ball={ball} />
                        ))}
                      </ul>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setExpanded((prev) => !prev)}
                    aria-expanded={expanded}
                    className="mt-3 inline-flex w-full items-center justify-center gap-1.5 border-y py-2.5 text-xs font-semibold uppercase tracking-[0.08em] transition-colors duration-150"
                    style={{
                      borderColor: 'var(--kb-rule)',
                      color: 'var(--kb-brand-ink)',
                      backgroundColor: 'transparent'
                    }}
                  >
                    {expanded ? (
                      <>
                        <span>Show Less</span>
                        <ChevronUp className="h-4 w-4" strokeWidth={1.75} />
                      </>
                    ) : (
                      <>
                        <span>Show More Commentary ({earlierBalls.length} earlier)</span>
                        <ChevronDown className="h-4 w-4" strokeWidth={1.75} />
                      </>
                    )}
                  </button>
                </>
              )}
            </div>
          )}
        </section>

        {/* INTERACTIVE TEAM COMPARISON LINE CHART (Real Match Data) */}
        <section>
          <div
            className="mb-3 flex flex-wrap items-baseline justify-between gap-2 border-b-2 pb-2"
            style={{ borderColor: 'var(--kb-ink)' }}
          >
            <h3 className="font-display text-lg font-extrabold tracking-tight" style={{ color: 'var(--kb-ink)' }}>
              Run Comparison
            </h3>
            <span className="text-[11px] font-medium" style={{ color: 'var(--kb-ink-3)' }}>
              Cumulative runs · Hover or tap an over
            </span>
          </div>

          <div
            className="rounded-md border p-4 sm:p-5"
            style={{ backgroundColor: 'var(--kb-paper)', borderColor: 'var(--kb-rule)' }}
          >
            <TeamComparisonChart
              innings={inningsList}
              maxOvers={scoreboard?.oversPerInnings || 5}
            />
          </div>
        </section>
      </div>
    </div>
  );
}
