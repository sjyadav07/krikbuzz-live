import { useState } from 'react';
import { Sparkles, ListOrdered, BarChart3, Award } from 'lucide-react';

function getOutcomeBadge(ball) {
  if (ball.isWicket) {
    return { text: 'W', cls: 'bg-rose-500 text-white border-rose-400/50' };
  }
  if (ball.isSix) {
    return { text: '6', cls: 'bg-amber-500 text-slate-950 border-amber-300/60' };
  }
  if (ball.isFour) {
    return { text: '4', cls: 'bg-emerald-500 text-slate-950 border-emerald-300/60' };
  }
  if (ball.extraType === 'wide') {
    return { text: ball.totalRuns > 1 ? `${ball.totalRuns}Wd` : 'Wd', cls: 'bg-indigo-500/25 text-indigo-200 border-indigo-400/40' };
  }
  if (ball.extraType === 'noball') {
    return { text: ball.totalRuns > 1 ? `${ball.totalRuns}Nb` : 'Nb', cls: 'bg-indigo-500/25 text-indigo-200 border-indigo-400/40' };
  }
  if (ball.extraType === 'bye') {
    return { text: `${ball.totalRuns}B`, cls: 'bg-sky-500/20 text-sky-200 border-sky-400/30' };
  }
  if (ball.extraType === 'legbye') {
    return { text: `${ball.totalRuns}Lb`, cls: 'bg-sky-500/20 text-sky-200 border-sky-400/30' };
  }
  if (ball.totalRuns === 0) {
    return { text: '0', cls: 'bg-slate-800 text-slate-400 border-slate-700' };
  }
  return { text: String(ball.totalRuns), cls: 'bg-slate-700/80 text-white border-slate-600' };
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

  return (
    <div className="space-y-4">
      {/* AI Innings Summary card (3 highlights) */}
      {mergedSummaries.length > 0 && (
        <div className="space-y-2.5">
          {mergedSummaries.map((sum) => (
            <div
              key={`${sum.innings}-${sum.overs}`}
              className="rounded-2xl border border-emerald-500/30 bg-gradient-to-br from-emerald-950/40 to-[#0e1726] p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Award className="h-4 w-4 text-emerald-400" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                    Innings {sum.innings} AI Summary — {sum.battingTeam} {sum.runs}/{sum.wickets} ({sum.overs})
                  </h3>
                </div>
                <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase text-emerald-300">
                  {sum.source === 'ai' ? 'Groq AI' : 'Grounded Stats'}
                </span>
              </div>
              <ul className="mt-2.5 space-y-1.5 text-xs leading-relaxed text-slate-200">
                {(sum.highlights || []).map((line, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="mt-1 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-[10px] font-bold text-emerald-300">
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

      {/* Sub-view selector */}
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex rounded-xl border border-slate-800 bg-[#0e1726] p-1">
          <button
            type="button"
            onClick={() => setView('feed')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              view === 'feed'
                ? 'bg-emerald-500 text-slate-950'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Commentary</span>
          </button>
          <button
            type="button"
            onClick={() => setView('scorecard')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              view === 'scorecard'
                ? 'bg-emerald-500 text-slate-950'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <ListOrdered className="h-3.5 w-3.5" />
            <span>Scorecard</span>
          </button>
          <button
            type="button"
            onClick={() => setView('overs')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              view === 'overs'
                ? 'bg-emerald-500 text-slate-950'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <BarChart3 className="h-3.5 w-3.5" />
            <span>Overs</span>
          </button>
        </div>

        <span className="text-[11px] text-slate-400 tabular-nums">
          {displayBalls.length} ball{displayBalls.length === 1 ? '' : 's'}
        </span>
      </div>

      {/* Commentary feed */}
      {view === 'feed' && (
        <div className="rounded-2xl border border-slate-800/90 bg-[#0e1726]">
          {displayBalls.length === 0 ? (
            <div className="px-4 py-12 text-center">
              <p className="text-sm font-medium text-slate-300">Waiting for the next delivery…</p>
              <p className="mt-1 text-xs text-slate-500">
                Live ball-by-ball updates and AI commentary stream here automatically.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-800/80">
              {displayBalls.slice(0, 60).map((ball, idx) => {
                const badge = getOutcomeBadge(ball);
                return (
                  <li
                    key={ball.seq}
                    className={`flex items-start gap-3 px-3.5 py-3 sm:px-4 ${
                      idx === 0 ? 'animate-ball-in bg-emerald-500/[0.04]' : ''
                    } ${ball.isWicket ? 'bg-rose-500/[0.05]' : ''}`}
                  >
                    <div className="flex w-11 shrink-0 flex-col items-center gap-1 pt-0.5">
                      <span className="text-[11px] font-bold text-slate-300 tabular-nums">
                        {ball.overDisplay}
                      </span>
                      <span
                        className={`inline-flex h-7 min-w-7 items-center justify-center rounded-full border px-1.5 text-[11px] font-extrabold tabular-nums ${badge.cls}`}
                      >
                        {badge.text}
                      </span>
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
                        <span className="font-semibold text-slate-200">{ball.bowler}</span>
                        <span>to</span>
                        <span className="font-semibold text-slate-200">{ball.striker}</span>
                        {ball.commentaryStatus === 'ai' && (
                          <span className="inline-flex items-center gap-0.5 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-bold uppercase text-emerald-300">
                            <Sparkles className="h-2.5 w-2.5" /> AI
                          </span>
                        )}
                        <span className="ml-auto text-[10px] text-slate-600 tabular-nums">
                          #{ball.seq}
                        </span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-slate-200 sm:text-[13px]">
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
        <div className="space-y-4">
          {inningsList.map((inn) => (
            <div
              key={inn.innings}
              className="overflow-hidden rounded-2xl border border-slate-800 bg-[#0e1726]"
            >
              <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900/60 px-4 py-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                  Innings {inn.innings} • {inn.battingTeam}
                </h3>
                <span className="text-xs font-bold text-white tabular-nums">
                  {inn.runs}/{inn.wickets} ({inn.overs})
                </span>
              </div>

              {/* Batters */}
              <div className="overflow-x-auto">
                <table className="w-full min-w-[340px] text-left text-xs">
                  <thead className="border-b border-slate-800/80 text-[10px] uppercase tracking-wider text-slate-400">
                    <tr>
                      <th className="px-4 py-2 font-semibold">Batter</th>
                      <th className="px-2 py-2 text-right font-semibold">R</th>
                      <th className="px-2 py-2 text-right font-semibold">B</th>
                      <th className="px-2 py-2 text-right font-semibold">4s</th>
                      <th className="px-2 py-2 text-right font-semibold">6s</th>
                      <th className="px-4 py-2 text-right font-semibold">SR</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {inn.batters?.length ? (
                      inn.batters.map((b) => (
                        <tr key={b.name} className="hover:bg-slate-800/30">
                          <td className="px-4 py-2">
                            <p className="font-semibold text-slate-100">{b.name}</p>
                            <p className="text-[10px] text-slate-400">{b.dismissal}</p>
                          </td>
                          <td className="px-2 py-2 text-right font-bold text-white tabular-nums">{b.runs}</td>
                          <td className="px-2 py-2 text-right text-slate-300 tabular-nums">{b.balls}</td>
                          <td className="px-2 py-2 text-right text-slate-300 tabular-nums">{b.fours}</td>
                          <td className="px-2 py-2 text-right text-slate-300 tabular-nums">{b.sixes}</td>
                          <td className="px-4 py-2 text-right text-emerald-300 tabular-nums">{b.strikeRate}</td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={6} className="px-4 py-4 text-center text-slate-500">
                          No batting entries yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Extras */}
              <div className="border-t border-slate-800/80 bg-slate-900/30 px-4 py-2 text-[11px] text-slate-400">
                Extras: <strong className="text-slate-200">{inn.extras?.total ?? 0}</strong>{' '}
                (wd {inn.extras?.wides ?? 0}, nb {inn.extras?.noBalls ?? 0}, b {inn.extras?.byes ?? 0}, lb {inn.extras?.legByes ?? 0})
              </div>

              {/* Bowlers */}
              <div className="overflow-x-auto border-t border-slate-800">
                <table className="w-full min-w-[340px] text-left text-xs">
                  <thead className="border-b border-slate-800/80 bg-slate-900/40 text-[10px] uppercase tracking-wider text-slate-400">
                    <tr>
                      <th className="px-4 py-2 font-semibold">Bowler</th>
                      <th className="px-2 py-2 text-right font-semibold">O</th>
                      <th className="px-2 py-2 text-right font-semibold">R</th>
                      <th className="px-2 py-2 text-right font-semibold">W</th>
                      <th className="px-4 py-2 text-right font-semibold">Econ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {inn.bowlers?.map((bw) => (
                      <tr key={bw.name} className="hover:bg-slate-800/30">
                        <td className="px-4 py-2 font-semibold text-slate-100">{bw.name}</td>
                        <td className="px-2 py-2 text-right text-slate-300 tabular-nums">{bw.overs}</td>
                        <td className="px-2 py-2 text-right text-slate-300 tabular-nums">{bw.runs}</td>
                        <td className="px-2 py-2 text-right font-bold text-amber-300 tabular-nums">{bw.wickets}</td>
                        <td className="px-4 py-2 text-right text-slate-300 tabular-nums">{bw.economy}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Fall of wickets */}
              {inn.fallOfWickets?.length > 0 && (
                <div className="border-t border-slate-800 px-4 py-2.5 text-[11px] text-slate-400">
                  <span className="font-semibold text-slate-300">Fall of wickets: </span>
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
        <div className="rounded-2xl border border-slate-800 bg-[#0e1726] p-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
            Runs per Over ({activeInnings?.battingTeam || 'Current Innings'})
          </h3>
          {activeInnings?.runsPerOver?.length ? (
            <div className="mt-4 space-y-3">
              {(() => {
                const maxRuns = Math.max(12, ...activeInnings.runsPerOver.map((o) => o.runs));
                return activeInnings.runsPerOver.map((ov) => (
                  <div key={ov.over} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-300">Over {ov.over}</span>
                      <span className="tabular-nums text-slate-300">
                        <strong className="text-white">{ov.runs}</strong> runs
                        {ov.wickets > 0 && (
                          <span className="ml-1.5 rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-bold text-rose-300">
                            {ov.wickets}W
                          </span>
                        )}
                      </span>
                    </div>
                    <div className="h-3 overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-300"
                        style={{ width: `${Math.max(4, (ov.runs / maxRuns) * 100)}%` }}
                      />
                    </div>
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {ov.balls?.map((token, i) => (
                        <span
                          key={i}
                          className="rounded bg-slate-800/90 px-1.5 py-0.5 text-[10px] font-semibold text-slate-300"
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
            <p className="py-8 text-center text-xs text-slate-500">
              Over-by-over chart appears once bowling begins.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
