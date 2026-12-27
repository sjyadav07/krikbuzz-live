import { useState } from 'react';
import { Award } from 'lucide-react';

export function ScorecardView({ scoreboard, summaries }) {
  const inningsList = scoreboard?.innings || [];
  const [selectedInn, setSelectedInn] = useState(
    inningsList.length > 1 ? inningsList[inningsList.length - 1].innings : 1
  );

  if (!inningsList.length) {
    return (
      <div className="border-y py-16 text-center" style={{ borderColor: 'var(--kb-rule)' }}>
        <p className="font-display text-base font-bold" style={{ color: 'var(--kb-ink)' }}>
          Scorecard awaiting first delivery
        </p>
        <p className="mt-1 text-xs" style={{ color: 'var(--kb-ink-3)' }}>
          Full batting and bowling tables populate live as the match progresses.
        </p>
      </div>
    );
  }

  const active = inningsList.find((i) => i.innings === selectedInn) || inningsList[0];
  const mergedSummaries =
    summaries?.length > 0 ? summaries : scoreboard?.inningsSummaries || [];
  const activeSummary = mergedSummaries.find((s) => s.innings === active.innings);

  return (
    <div className="space-y-6">
      {/* Innings Selector Tabs */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b pb-3" style={{ borderColor: 'var(--kb-rule)' }}>
        <div className="flex flex-wrap items-center gap-3">
          {inningsList.map((inn) => {
            const isSel = inn.innings === active.innings;
            return (
              <button
                key={inn.innings}
                type="button"
                onClick={() => setSelectedInn(inn.innings)}
                className="border-b-2 pb-1 text-left transition-colors"
                style={{
                  borderColor: isSel ? 'var(--kb-brand)' : 'transparent',
                  color: isSel ? 'var(--kb-ink)' : 'var(--kb-ink-3)'
                }}
              >
                <span className="font-display block text-sm font-extrabold">
                  {inn.battingTeam} Innings
                </span>
                <span className="text-xs font-medium tabular-nums">
                  {inn.runs}/{inn.wickets} ({inn.overs} ov · RR {inn.runRate.toFixed(2)})
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Split Broadsheet: Batting Left | Bowling + Highlights Right */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        {/* Batting Column */}
        <div>
          <h3
            className="mb-2 border-b-2 pb-1.5 font-display text-sm font-extrabold uppercase tracking-wider"
            style={{ borderColor: 'var(--kb-ink)', color: 'var(--kb-ink)' }}
          >
            Batting
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[380px] text-left text-xs">
              <thead
                className="border-b text-[10px] font-bold uppercase tracking-[0.1em]"
                style={{ borderColor: 'var(--kb-rule)', color: 'var(--kb-ink-3)' }}
              >
                <tr>
                  <th className="py-2.5 pr-3">Batter</th>
                  <th className="px-2.5 py-2.5 text-right">R</th>
                  <th className="px-2.5 py-2.5 text-right">B</th>
                  <th className="px-2.5 py-2.5 text-right">4s</th>
                  <th className="px-2.5 py-2.5 text-right">6s</th>
                  <th className="py-2.5 pl-2.5 text-right">SR</th>
                </tr>
              </thead>
              <tbody>
                {active.batters?.length ? (
                  active.batters.map((b) => (
                    <tr
                      key={b.name}
                      className="border-b"
                      style={{ borderColor: 'var(--kb-rule)' }}
                    >
                      <td className="py-2.5 pr-3">
                        <p className="font-semibold" style={{ color: 'var(--kb-ink)' }}>
                          {b.name}
                          {!b.isOut && (
                            <span className="ml-1" style={{ color: 'var(--kb-brand-ink)' }}>
                              *
                            </span>
                          )}
                        </p>
                        <p className="text-[11px]" style={{ color: 'var(--kb-ink-3)' }}>
                          {b.dismissal}
                        </p>
                      </td>
                      <td className="px-2.5 py-2.5 text-right font-display text-sm font-bold tabular-nums" style={{ color: 'var(--kb-ink)' }}>
                        {b.runs}
                      </td>
                      <td className="px-2.5 py-2.5 text-right tabular-nums" style={{ color: 'var(--kb-ink-2)' }}>
                        {b.balls}
                      </td>
                      <td className="px-2.5 py-2.5 text-right tabular-nums" style={{ color: 'var(--kb-ink-2)' }}>
                        {b.fours}
                      </td>
                      <td className="px-2.5 py-2.5 text-right tabular-nums" style={{ color: 'var(--kb-ink-2)' }}>
                        {b.sixes}
                      </td>
                      <td className="py-2.5 pl-2.5 text-right font-medium tabular-nums" style={{ color: 'var(--kb-ink-2)' }}>
                        {b.strikeRate}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} className="py-8 text-center" style={{ color: 'var(--kb-ink-3)' }}>
                      No batting entries recorded yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Extras + Total */}
          <div
            className="mt-2 flex flex-wrap items-center justify-between gap-2 border-b py-2.5 text-xs"
            style={{ borderColor: 'var(--kb-rule)', color: 'var(--kb-ink-2)' }}
          >
            <span>
              <strong>Extras:</strong> {active.extras?.total ?? 0}{' '}
              <span style={{ color: 'var(--kb-ink-3)' }}>
                (wd {active.extras?.wides ?? 0}, nb {active.extras?.noBalls ?? 0}, b {active.extras?.byes ?? 0}, lb {active.extras?.legByes ?? 0})
              </span>
            </span>
            <span className="font-display text-sm font-extrabold tabular-nums" style={{ color: 'var(--kb-ink)' }}>
              Total {active.runs}/{active.wickets} ({active.overs})
            </span>
          </div>

          {/* Fall of Wickets */}
          {active.fallOfWickets?.length > 0 && (
            <div className="mt-5">
              <h4
                className="mb-2 text-[10px] font-bold uppercase tracking-[0.14em]"
                style={{ color: 'var(--kb-ink-3)' }}
              >
                Fall of Wickets
              </h4>
              <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs tabular-nums">
                {active.fallOfWickets.map((f) => (
                  <span key={f.seq} style={{ color: 'var(--kb-ink-2)' }}>
                    <strong style={{ color: 'var(--kb-out)' }}>{f.score}</strong> {f.player}{' '}
                    <span style={{ color: 'var(--kb-ink-3)' }}>({f.overs})</span>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Bowling + Summary Column */}
        <div className="space-y-7">
          <div>
            <h3
              className="mb-2 border-b-2 pb-1.5 font-display text-sm font-extrabold uppercase tracking-wider"
              style={{ borderColor: 'var(--kb-ink)', color: 'var(--kb-ink)' }}
            >
              Bowling
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[300px] text-left text-xs">
                <thead
                  className="border-b text-[10px] font-bold uppercase tracking-[0.1em]"
                  style={{ borderColor: 'var(--kb-rule)', color: 'var(--kb-ink-3)' }}
                >
                  <tr>
                    <th className="py-2.5 pr-3">Bowler</th>
                    <th className="px-2 py-2.5 text-right">O</th>
                    <th className="px-2 py-2.5 text-right">R</th>
                    <th className="px-2 py-2.5 text-right">W</th>
                    <th className="py-2.5 pl-2 text-right">Econ</th>
                  </tr>
                </thead>
                <tbody>
                  {active.bowlers?.map((bw) => (
                    <tr
                      key={bw.name}
                      className="border-b"
                      style={{ borderColor: 'var(--kb-rule)' }}
                    >
                      <td className="py-2.5 pr-3 font-semibold" style={{ color: 'var(--kb-ink)' }}>
                        {bw.name}
                      </td>
                      <td className="px-2 py-2.5 text-right tabular-nums" style={{ color: 'var(--kb-ink-2)' }}>
                        {bw.overs}
                      </td>
                      <td className="px-2 py-2.5 text-right tabular-nums" style={{ color: 'var(--kb-ink-2)' }}>
                        {bw.runs}
                      </td>
                      <td
                        className="px-2 py-2.5 text-right font-display text-sm font-extrabold tabular-nums"
                        style={{ color: bw.wickets > 0 ? 'var(--kb-out)' : 'var(--kb-ink)' }}
                      >
                        {bw.wickets}
                      </td>
                      <td className="py-2.5 pl-2 text-right tabular-nums" style={{ color: 'var(--kb-ink-2)' }}>
                        {bw.economy}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {activeSummary && (
            <div
              className="border-l-4 py-1 pl-4"
              style={{ borderColor: 'var(--kb-brand)' }}
            >
              <div className="flex items-center gap-2">
                <Award className="h-4 w-4" strokeWidth={1.65} style={{ color: 'var(--kb-brand-ink)' }} />
                <h4 className="font-display text-xs font-extrabold uppercase tracking-wider" style={{ color: 'var(--kb-ink)' }}>
                  Innings Highlights
                </h4>
              </div>
              <ul className="mt-2 space-y-1.5 text-xs leading-relaxed" style={{ color: 'var(--kb-ink-2)' }}>
                {(activeSummary.highlights || []).map((line, i) => (
                  <li key={i}>
                    <strong className="mr-1.5" style={{ color: 'var(--kb-brand-ink)' }}>
                      {i + 1}.
                    </strong>
                    {line}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
