import { ManhattanChart, TeamComparisonChart } from './OverProgressionChart.jsx';

export function OversView({ scoreboard }) {
  const inningsList = scoreboard?.innings || [];
  const active = inningsList[inningsList.length - 1];
  const overs = active?.runsPerOver || [];

  return (
    <div className="space-y-8">
      {/* Charts Grid: Preserved Manhattan Bar Chart + New Team Comparison Line Chart */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {/* Existing Manhattan Chart (Preserved) */}
        <section>
          <div
            className="mb-3 flex flex-wrap items-baseline justify-between gap-2 border-b-2 pb-2"
            style={{ borderColor: 'var(--kb-ink)' }}
          >
            <h2 className="font-display text-lg font-extrabold tracking-tight" style={{ color: 'var(--kb-ink)' }}>
              Runs per Over
            </h2>
            <div className="flex items-center gap-3 text-[11px] font-medium" style={{ color: 'var(--kb-ink-3)' }}>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-xs" style={{ backgroundColor: 'var(--kb-brand)' }} />
                No wicket
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-xs" style={{ backgroundColor: 'var(--kb-gold-solid)' }} />
                Wicket
              </span>
            </div>
          </div>

          <div
            className="rounded-lg border p-4 sm:p-5"
            style={{ backgroundColor: 'var(--kb-paper)', borderColor: 'var(--kb-rule)' }}
          >
            <ManhattanChart runsPerOver={overs} />
          </div>
        </section>

        {/* New Interactive Team Comparison Line Chart */}
        <section>
          <div
            className="mb-3 flex flex-wrap items-baseline justify-between gap-2 border-b-2 pb-2"
            style={{ borderColor: 'var(--kb-ink)' }}
          >
            <h2 className="font-display text-lg font-extrabold tracking-tight" style={{ color: 'var(--kb-ink)' }}>
              Team Comparison
            </h2>
            <span className="text-[11px] font-medium" style={{ color: 'var(--kb-ink-3)' }}>
              Cumulative runs · Hover over
            </span>
          </div>

          <div
            className="rounded-lg border p-4 sm:p-5"
            style={{ backgroundColor: 'var(--kb-paper)', borderColor: 'var(--kb-rule)' }}
          >
            <TeamComparisonChart
              innings={inningsList}
              maxOvers={scoreboard?.oversPerInnings || 5}
            />
          </div>
        </section>
      </div>

      {/* Horizontal Over-by-Over Ledger */}
      <section>
        <h3
          className="mb-3 border-b pb-2 text-[10px] font-bold uppercase tracking-[0.14em]"
          style={{ borderColor: 'var(--kb-rule)', color: 'var(--kb-ink-3)' }}
        >
          Delivery Breakdown · {active?.battingTeam || 'Current Innings'}
        </h3>

        {overs.length === 0 ? (
          <p className="py-10 text-center text-xs" style={{ color: 'var(--kb-ink-3)' }}>
            No overs bowled yet in this innings.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2">
            {overs.map((ov) => (
              <div
                key={ov.over}
                className="flex flex-col gap-2 border-b pb-4"
                style={{ borderColor: 'var(--kb-rule)' }}
              >
                <div className="flex items-baseline justify-between">
                  <span className="font-display text-base font-extrabold" style={{ color: 'var(--kb-ink)' }}>
                    Over {String(ov.over).padStart(2, '0')}
                  </span>
                  <div className="flex items-center gap-2 text-xs tabular-nums">
                    <span className="font-bold" style={{ color: 'var(--kb-ink)' }}>
                      {ov.runs} run{ov.runs === 1 ? '' : 's'}
                    </span>
                    {ov.wickets > 0 && (
                      <span
                        className="rounded-sm px-1.5 py-0.5 text-[10px] font-bold uppercase text-white"
                        style={{ backgroundColor: 'var(--kb-out-solid)' }}
                      >
                        {ov.wickets} wkt
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {ov.balls?.map((token, idx) => (
                    <span
                      key={idx}
                      className="inline-flex h-7 min-w-7 items-center justify-center rounded-sm border px-1.5 text-xs font-bold tabular-nums"
                      style={
                        token.startsWith('W') && token !== 'Wd'
                          ? { backgroundColor: 'var(--kb-out-solid)', borderColor: 'var(--kb-out-solid)', color: '#fff' }
                          : token === '6'
                            ? { backgroundColor: 'var(--kb-gold-solid)', borderColor: 'var(--kb-gold-solid)', color: '#fff' }
                            : token === '4'
                              ? { backgroundColor: 'var(--kb-brand)', borderColor: 'var(--kb-brand)', color: '#fff' }
                              : { backgroundColor: 'var(--kb-tint-soft)', borderColor: 'var(--kb-rule-strong)', color: 'var(--kb-ink-2)' }
                      }
                    >
                      {token}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
