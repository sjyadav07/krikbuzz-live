import { useState } from 'react';
import { Sparkles, ListOrdered, BarChart3, Award } from 'lucide-react';

function getOutcomeBadge(ball) {
  if (ball.isWicket) {
    return { text: 'W', style: { backgroundColor: 'var(--kb-wicket)', borderColor: 'var(--kb-wicket)', color: '#fff' } };
  }
  if (ball.isSix) {
    return { text: '6', style: { backgroundColor: 'var(--kb-six)', borderColor: 'var(--kb-six)', color: '#fff' } };
  }
  if (ball.isFour) {
    return { text: '4', style: { backgroundColor: 'var(--kb-four)', borderColor: 'var(--kb-four)', color: '#fff' } };
  }
  if (ball.extraType === 'wide') {
    return {
      text: ball.totalRuns > 1 ? `${ball.totalRuns}Wd` : 'Wd',
      style: { backgroundColor: 'var(--kb-info-soft)', borderColor: 'var(--kb-info-border)', color: 'var(--kb-info)' }
    };
  }
  if (ball.extraType === 'noball') {
    return {
      text: ball.totalRuns > 1 ? `${ball.totalRuns}Nb` : 'Nb',
      style: { backgroundColor: 'var(--kb-info-soft)', borderColor: 'var(--kb-info-border)', color: 'var(--kb-info)' }
    };
  }
  if (ball.extraType === 'bye') {
    return {
      text: `${ball.totalRuns}B`,
      style: { backgroundColor: 'var(--kb-info-soft)', borderColor: 'var(--kb-info-border)', color: 'var(--kb-info)' }
    };
  }
  if (ball.extraType === 'legbye') {
    return {
      text: `${ball.totalRuns}Lb`,
      style: { backgroundColor: 'var(--kb-info-soft)', borderColor: 'var(--kb-info-border)', color: 'var(--kb-info)' }
    };
  }
  if (ball.totalRuns === 0) {
    return {
      text: '0',
      style: { backgroundColor: 'var(--kb-surface-muted)', borderColor: 'var(--kb-border)', color: 'var(--kb-ink-muted)' }
    };
  }
  return {
    text: String(ball.totalRuns),
    style: { backgroundColor: 'var(--kb-surface-elevated)', borderColor: 'var(--kb-border-strong)', color: 'var(--kb-ink)' }
  };
}

export function CommentaryFeed({ balls, scoreboard, summaries }) {
  const [view, setView] = useState('feed'); // 'feed' | 'scorecard' | 'overs'

  const activeCycleBalls = scoreboard
    ? balls.filter((b) => (b.cycle ?? scoreboard.cycle) === scoreboard.cycle)
    : balls;

  const displayBalls = [...activeCycleBalls].sort((a, b) => b.seq - a.seq);
  const inningsList = scoreboard?.innings || [];
  const activeInnings = inningsList[inningsList.length - 1];
  const mergedSummaries =
    summaries?.length > 0 ? summaries : scoreboard?.inningsSummaries || [];

  const subTabs = [
    { id: 'feed', label: 'Commentary', icon: Sparkles },
    { id: 'scorecard', label: 'Scorecard', icon: ListOrdered },
    { id: 'overs', label: 'Overs', icon: BarChart3 }
  ];

  return (
    <div className="space-y-4">
      {/* AI Innings Summary cards */}
      {mergedSummaries.length > 0 && (
        <div className="space-y-2.5">
          {mergedSummaries.map((sum) => (
            <div
              key={`${sum.innings}-${sum.overs}`}
              className="kb-card animate-feed-in overflow-hidden rounded-2xl border"
              style={{ borderColor: 'var(--kb-brand-border)' }}
            >
              <div
                className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2.5"
                style={{
                  backgroundColor: 'var(--kb-brand-soft)',
                  borderColor: 'var(--kb-brand-border)'
                }}
              >
                <div className="flex items-center gap-2">
                  <Award className="h-4 w-4" style={{ color: 'var(--kb-brand)' }} />
                  <h3
                    className="text-xs font-bold uppercase tracking-wider"
                    style={{ color: 'var(--kb-brand-ink)' }}
                  >
                    Innings {sum.innings} Summary — {sum.battingTeam} {sum.runs}/{sum.wickets} ({sum.overs})
                  </h3>
                </div>
                <span
                  className="rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase"
                  style={{
                    backgroundColor: 'var(--kb-surface)',
                    borderColor: 'var(--kb-brand-border)',
                    color: 'var(--kb-brand-ink)'
                  }}
                >
                  {sum.source === 'ai' ? 'Groq AI' : 'Grounded Stats'}
                </span>
              </div>
              <ul className="space-y-2 p-4 text-xs leading-relaxed" style={{ color: 'var(--kb-ink-secondary)' }}>
                {(sum.highlights || []).map((line, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span
                      className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] font-bold"
                      style={{
                        backgroundColor: 'var(--kb-brand-soft)',
                        color: 'var(--kb-brand-ink)'
                      }}
                    >
                      {idx + 1}
                    </span>
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}

      {/* Sub-view switcher */}
      <div className="flex items-center justify-between gap-2">
        <div
          className="inline-flex rounded-xl border p-1"
          style={{
            backgroundColor: 'var(--kb-surface)',
            borderColor: 'var(--kb-border)'
          }}
        >
          {subTabs.map((t) => {
            const Icon = t.icon;
            const active = view === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setView(t.id)}
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors"
                style={
                  active
                    ? { backgroundColor: 'var(--kb-brand)', color: '#ffffff' }
                    : { color: 'var(--kb-ink-muted)' }
                }
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        <span className="text-[11px] font-medium tabular-nums" style={{ color: 'var(--kb-ink-muted)' }}>
          {displayBalls.length} ball{displayBalls.length === 1 ? '' : 's'}
        </span>
      </div>

      {/* Ball-by-Ball Commentary */}
      {view === 'feed' && (
        <div className="kb-card animate-tab-panel overflow-hidden rounded-2xl">
          {displayBalls.length === 0 ? (
            <div className="px-4 py-12 text-center">
              <p className="text-sm font-semibold" style={{ color: 'var(--kb-ink-secondary)' }}>
                Waiting for the next delivery…
              </p>
              <p className="mt-1 text-xs" style={{ color: 'var(--kb-ink-muted)' }}>
                Live ball-by-ball updates and AI commentary stream here automatically.
              </p>
            </div>
          ) : (
            <ul>
              {displayBalls.slice(0, 60).map((ball, idx) => {
                const badge = getOutcomeBadge(ball);
                return (
                  <li
                    key={ball.seq}
                    className={`flex items-start gap-3 border-b px-3.5 py-3 transition-colors last:border-b-0 sm:px-4 ${
                      idx === 0 ? 'animate-feed-in' : ''
                    }`}
                    style={{
                      borderColor: 'var(--kb-border)',
                      backgroundColor: ball.isWicket
                        ? 'var(--kb-wicket-soft)'
                        : idx === 0
                          ? 'var(--kb-surface-elevated)'
                          : 'transparent'
                    }}
                  >
                    <div className="flex w-11 shrink-0 flex-col items-center gap-1 pt-0.5">
                      <span
                        className="text-[11px] font-bold tabular-nums"
                        style={{ color: 'var(--kb-ink-secondary)' }}
                      >
                        {ball.overDisplay}
                      </span>
                      <span
                        className="inline-flex h-7 min-w-7 items-center justify-center rounded-full border px-1.5 text-[11px] font-extrabold tabular-nums"
                        style={badge.style}
                      >
                        {badge.text}
                      </span>
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span className="font-semibold" style={{ color: 'var(--kb-ink)' }}>
                          {ball.bowler}
                        </span>
                        <span style={{ color: 'var(--kb-ink-muted)' }}>to</span>
                        <span className="font-semibold" style={{ color: 'var(--kb-ink)' }}>
                          {ball.striker}
                        </span>
                        {ball.commentaryStatus === 'ai' && (
                          <span
                            className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[9px] font-bold uppercase"
                            style={{
                              backgroundColor: 'var(--kb-brand-soft)',
                              color: 'var(--kb-brand-ink)'
                            }}
                          >
                            <Sparkles className="h-2.5 w-2.5" /> AI
                          </span>
                        )}
                        <span
                          className="ml-auto text-[10px] tabular-nums"
                          style={{ color: 'var(--kb-ink-muted)' }}
                        >
                          #{ball.seq}
                        </span>
                      </div>
                      <p
                        className="mt-1 text-xs leading-relaxed sm:text-[13px]"
                        style={{ color: 'var(--kb-ink-secondary)' }}
                      >
                        {ball.commentary || 'Updating commentary…'}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      {/* Full Batting & Bowling Scorecard */}
      {view === 'scorecard' && (
        <div className="animate-tab-panel space-y-4">
          {inningsList.map((inn) => (
            <div key={inn.innings} className="kb-card overflow-hidden rounded-2xl">
              <div
                className="flex items-center justify-between border-b px-4 py-2.5"
                style={{
                  backgroundColor: 'var(--kb-surface-elevated)',
                  borderColor: 'var(--kb-border)'
                }}
              >
                <h3
                  className="text-xs font-bold uppercase tracking-wider"
                  style={{ color: 'var(--kb-brand-ink)' }}
                >
                  Innings {inn.innings} • {inn.battingTeam}
                </h3>
                <span className="text-xs font-bold tabular-nums" style={{ color: 'var(--kb-ink)' }}>
                  {inn.runs}/{inn.wickets} ({inn.overs})
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[340px] text-left text-xs">
                  <thead
                    className="border-b text-[10px] uppercase tracking-wider"
                    style={{
                      borderColor: 'var(--kb-border)',
                      color: 'var(--kb-ink-muted)'
                    }}
                  >
                    <tr>
                      <th className="px-4 py-2 font-semibold">Batter</th>
                      <th className="px-2 py-2 text-right font-semibold">R</th>
                      <th className="px-2 py-2 text-right font-semibold">B</th>
                      <th className="px-2 py-2 text-right font-semibold">4s</th>
                      <th className="px-2 py-2 text-right font-semibold">6s</th>
                      <th className="px-4 py-2 text-right font-semibold">SR</th>
                    </tr>
                  </thead>
                  <tbody>
                    {inn.batters?.length ? (
                      inn.batters.map((b) => (
                        <tr
                          key={b.name}
                          className="border-b last:border-b-0"
                          style={{ borderColor: 'var(--kb-border)' }}
                        >
                          <td className="px-4 py-2.5">
                            <p className="font-semibold" style={{ color: 'var(--kb-ink)' }}>{b.name}</p>
                            <p className="text-[10px]" style={{ color: 'var(--kb-ink-muted)' }}>{b.dismissal}</p>
                          </td>
                          <td className="px-2 py-2.5 text-right font-bold tabular-nums" style={{ color: 'var(--kb-ink)' }}>{b.runs}</td>
                          <td className="px-2 py-2.5 text-right tabular-nums" style={{ color: 'var(--kb-ink-secondary)' }}>{b.balls}</td>
                          <td className="px-2 py-2.5 text-right tabular-nums" style={{ color: 'var(--kb-ink-secondary)' }}>{b.fours}</td>
                          <td className="px-2 py-2.5 text-right tabular-nums" style={{ color: 'var(--kb-ink-secondary)' }}>{b.sixes}</td>
                          <td className="px-4 py-2.5 text-right font-medium tabular-nums" style={{ color: 'var(--kb-brand-ink)' }}>{b.strikeRate}</td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={6} className="px-4 py-4 text-center" style={{ color: 'var(--kb-ink-muted)' }}>
                          No batting entries yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div
                className="border-t px-4 py-2 text-[11px]"
                style={{
                  backgroundColor: 'var(--kb-surface-elevated)',
                  borderColor: 'var(--kb-border)',
                  color: 'var(--kb-ink-muted)'
                }}
              >
                Extras:{' '}
                <strong style={{ color: 'var(--kb-ink)' }}>{inn.extras?.total ?? 0}</strong>{' '}
                (wd {inn.extras?.wides ?? 0}, nb {inn.extras?.noBalls ?? 0}, b {inn.extras?.byes ?? 0}, lb {inn.extras?.legByes ?? 0})
              </div>

              <div className="overflow-x-auto border-t" style={{ borderColor: 'var(--kb-border)' }}>
                <table className="w-full min-w-[340px] text-left text-xs">
                  <thead
                    className="border-b text-[10px] uppercase tracking-wider"
                    style={{
                      backgroundColor: 'var(--kb-surface-elevated)',
                      borderColor: 'var(--kb-border)',
                      color: 'var(--kb-ink-muted)'
                    }}
                  >
                    <tr>
                      <th className="px-4 py-2 font-semibold">Bowler</th>
                      <th className="px-2 py-2 text-right font-semibold">O</th>
                      <th className="px-2 py-2 text-right font-semibold">R</th>
                      <th className="px-2 py-2 text-right font-semibold">W</th>
                      <th className="px-4 py-2 text-right font-semibold">Econ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {inn.bowlers?.map((bw) => (
                      <tr
                        key={bw.name}
                        className="border-b last:border-b-0"
                        style={{ borderColor: 'var(--kb-border)' }}
                      >
                        <td className="px-4 py-2.5 font-semibold" style={{ color: 'var(--kb-ink)' }}>{bw.name}</td>
                        <td className="px-2 py-2.5 text-right tabular-nums" style={{ color: 'var(--kb-ink-secondary)' }}>{bw.overs}</td>
                        <td className="px-2 py-2.5 text-right tabular-nums" style={{ color: 'var(--kb-ink-secondary)' }}>{bw.runs}</td>
                        <td className="px-2 py-2.5 text-right font-bold tabular-nums" style={{ color: 'var(--kb-six)' }}>{bw.wickets}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums" style={{ color: 'var(--kb-ink-secondary)' }}>{bw.economy}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {inn.fallOfWickets?.length > 0 && (
                <div
                  className="border-t px-4 py-2.5 text-[11px]"
                  style={{ borderColor: 'var(--kb-border)', color: 'var(--kb-ink-muted)' }}
                >
                  <span className="font-semibold" style={{ color: 'var(--kb-ink-secondary)' }}>
                    Fall of wickets:{' '}
                  </span>
                  {inn.fallOfWickets
                    .map((f) => `${f.score} (${f.player}, ${f.overs})`)
                    .join(', ')}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Overs Run Chart */}
      {view === 'overs' && (
        <div className="kb-card animate-tab-panel rounded-2xl p-4 sm:p-5">
          <h3
            className="text-xs font-bold uppercase tracking-wider"
            style={{ color: 'var(--kb-ink-secondary)' }}
          >
            Runs per Over ({activeInnings?.battingTeam || 'Current Innings'})
          </h3>
          {activeInnings?.runsPerOver?.length ? (
            <div className="mt-4 space-y-3.5">
              {(() => {
                const maxRuns = Math.max(12, ...activeInnings.runsPerOver.map((o) => o.runs));
                return activeInnings.runsPerOver.map((ov) => (
                  <div key={ov.over} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold" style={{ color: 'var(--kb-ink)' }}>
                        Over {ov.over}
                      </span>
                      <span className="tabular-nums" style={{ color: 'var(--kb-ink-secondary)' }}>
                        <strong style={{ color: 'var(--kb-ink)' }}>{ov.runs}</strong> runs
                        {ov.wickets > 0 && (
                          <span
                            className="ml-1.5 rounded px-1.5 py-0.5 text-[10px] font-bold"
                            style={{
                              backgroundColor: 'var(--kb-wicket-soft)',
                              color: 'var(--kb-wicket)'
                            }}
                          >
                            {ov.wickets}W
                          </span>
                        )}
                      </span>
                    </div>
                    <div
                      className="h-2.5 overflow-hidden rounded-full"
                      style={{ backgroundColor: 'var(--kb-surface-muted)' }}
                    >
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${Math.max(5, (ov.runs / maxRuns) * 100)}%`,
                          backgroundColor: 'var(--kb-brand)'
                        }}
                      />
                    </div>
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {ov.balls?.map((token, i) => (
                        <span
                          key={i}
                          className="rounded border px-1.5 py-0.5 text-[10px] font-semibold"
                          style={{
                            backgroundColor: 'var(--kb-surface-elevated)',
                            borderColor: 'var(--kb-border)',
                            color: 'var(--kb-ink-secondary)'
                          }}
                        >
                          {token}
                        </span>
                      ))}
                    </div>
                  </div>
                ));
              })()}
            </div>
          ) : (
            <p className="py-8 text-center text-xs" style={{ color: 'var(--kb-ink-muted)' }}>
              Over-by-over chart appears once bowling begins.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
