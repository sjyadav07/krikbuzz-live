import { useState } from 'react';

/**
 * Lightweight, hand-crafted SVG cricket visualizations (zero extra dependencies):
 * - OverSparkline: compact left-rail progression chart with wicket markers
 * - ManhattanChart: existing TV broadcast runs-per-over bar chart (preserved)
 * - TeamComparisonChart: interactive cumulative worm chart comparing both teams
 */

function toCumulativeSeries(runsPerOver = []) {
  if (!runsPerOver.length) return [];
  const sorted = [...runsPerOver].sort((a, b) => a.over - b.over);
  const series = [{ over: 0, cumulative: 0, overRuns: 0, wickets: 0 }];
  let total = 0;

  for (const ov of sorted) {
    total += ov.runs ?? 0;
    series.push({
      over: ov.over,
      cumulative: total,
      overRuns: ov.runs ?? 0,
      wickets: ov.wickets ?? 0
    });
  }
  return series;
}

export function OverSparkline({ runsPerOver = [] }) {
  if (!runsPerOver.length) {
    return (
      <div
        className="flex h-20 items-center justify-center rounded border border-dashed text-[11px]"
        style={{ borderColor: 'var(--kb-rule-strong)', color: 'var(--kb-ink-3)' }}
      >
        Chart appears after Over 1
      </div>
    );
  }

  const maxRuns = Math.max(12, ...runsPerOver.map((o) => o.runs));
  const width = 220;
  const height = 76;
  const padX = 12;
  const padY = 12;
  const usableW = width - padX * 2;
  const usableH = height - padY * 2;
  const stepX = runsPerOver.length === 1 ? 0 : usableW / (runsPerOver.length - 1);

  const points = runsPerOver.map((o, i) => ({
    x: runsPerOver.length === 1 ? width / 2 : padX + i * stepX,
    y: padY + usableH - (o.runs / maxRuns) * usableH,
    over: o.over,
    runs: o.runs,
    wickets: o.wickets
  }));

  const pathD = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');

  return (
    <div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-20 w-full overflow-visible"
        role="img"
        aria-label="Runs per over trend"
      >
        <line
          x1={padX}
          y1={height - padY}
          x2={width - padX}
          y2={height - padY}
          stroke="var(--kb-rule-strong)"
          strokeWidth="1"
        />
        {points.length > 1 && (
          <path
            d={pathD}
            fill="none"
            stroke="var(--kb-brand-ink)"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="kb-chart-line"
          />
        )}
        {points.map((p) => (
          <circle
            key={p.over}
            cx={p.x}
            cy={p.y}
            r={p.wickets > 0 ? 4.5 : 3}
            fill={p.wickets > 0 ? 'var(--kb-out-solid)' : 'var(--kb-brand-ink)'}
            stroke="var(--kb-paper)"
            strokeWidth="1.5"
          />
        ))}
      </svg>
      <div
        className="mt-1 flex justify-between text-[10px] font-medium tabular-nums"
        style={{ color: 'var(--kb-ink-3)' }}
      >
        <span>Ov {runsPerOver[0].over}</span>
        <span>Peak: {Math.max(...runsPerOver.map((o) => o.runs))} runs</span>
        <span>Ov {runsPerOver[runsPerOver.length - 1].over}</span>
      </div>
    </div>
  );
}

export function ManhattanChart({ runsPerOver = [] }) {
  if (!runsPerOver.length) {
    return (
      <div
        className="flex h-52 items-center justify-center rounded-lg border border-dashed text-xs"
        style={{ borderColor: 'var(--kb-rule-strong)', color: 'var(--kb-ink-3)' }}
      >
        Manhattan chart appears once bowling begins.
      </div>
    );
  }

  const maxRuns = Math.max(12, ...runsPerOver.map((o) => o.runs));
  const chartHeight = 190;
  const barWidth = Math.min(54, Math.max(24, Math.floor(380 / Math.max(runsPerOver.length, 1))));
  const gap = 18;
  const svgW = Math.max(360, runsPerOver.length * (barWidth + gap) + 56);
  const baseLineY = chartHeight - 28;
  const maxBarH = baseLineY - 26;

  return (
    <div className="w-full overflow-x-auto">
      <svg
        viewBox={`0 0 ${svgW} ${chartHeight}`}
        className="h-52 w-full min-w-[320px]"
        role="img"
        aria-label="Manhattan runs per over chart"
      >
        {[0, 0.5, 1].map((ratio) => {
          const y = baseLineY - maxBarH * ratio;
          const label = Math.round(maxRuns * ratio);
          return (
            <g key={ratio}>
              <line
                x1="32"
                y1={y}
                x2={svgW - 12}
                y2={y}
                stroke="var(--kb-rule)"
                strokeDasharray={ratio === 0 ? undefined : '3 3'}
                strokeWidth="1"
              />
              <text
                x="24"
                y={y + 3}
                textAnchor="end"
                fontSize="10"
                fill="var(--kb-ink-3)"
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {label}
              </text>
            </g>
          );
        })}

        {runsPerOver.map((ov, idx) => {
          const barH = Math.max(ov.runs === 0 ? 2 : 6, (ov.runs / maxRuns) * maxBarH);
          const x = 44 + idx * (barWidth + gap);
          const y = baseLineY - barH;
          const hasWicket = ov.wickets > 0;

          return (
            <g key={ov.over}>
              <rect
                x={x}
                y={y}
                width={barWidth}
                height={barH}
                rx="3"
                fill={hasWicket ? 'var(--kb-gold-solid)' : 'var(--kb-brand)'}
                className="kb-chart-bar"
              />
              <text
                x={x + barWidth / 2}
                y={y - 6}
                textAnchor="middle"
                fontSize="11"
                fontWeight="700"
                fill="var(--kb-ink)"
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {ov.runs}
              </text>
              {hasWicket &&
                Array.from({ length: Math.min(ov.wickets, 3) }).map((_, wi) => (
                  <circle
                    key={wi}
                    cx={x + barWidth / 2 - (Math.min(ov.wickets, 3) - 1) * 5 + wi * 10}
                    cy={Math.max(8, y - 20)}
                    r="3.5"
                    fill="var(--kb-out-solid)"
                  />
                ))}
              <text
                x={x + barWidth / 2}
                y={baseLineY + 16}
                textAnchor="middle"
                fontSize="10"
                fontWeight="600"
                fill="var(--kb-ink-3)"
              >
                Ov {ov.over}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function TeamComparisonChart({ innings = [], maxOvers = 5 }) {
  const [hoveredOver, setHoveredOver] = useState(null);

  const inn1 = innings.find((i) => i.innings === 1) || innings[0] || null;
  const inn2 = innings.find((i) => i.innings === 2) || null;

  const series1 = toCumulativeSeries(inn1?.runsPerOver || []);
  const series2 = toCumulativeSeries(inn2?.runsPerOver || []);

  const team1Name = inn1?.battingTeam || 'Team 1';
  const team2Name = inn2?.battingTeam || inn1?.bowlingTeam || 'Team 2';

  const hasData = series1.length > 1 || series2.length > 1;

  if (!hasData) {
    return (
      <div
        className="flex h-52 items-center justify-center rounded-lg border border-dashed text-xs"
        style={{ borderColor: 'var(--kb-rule-strong)', color: 'var(--kb-ink-3)' }}
      >
        Team run comparison appears once the first over starts.
      </div>
    );
  }

  const totalOversAxis = Math.max(
    maxOvers || 5,
    ...series1.map((p) => p.over),
    ...series2.map((p) => p.over),
    1
  );

  const rawMaxRuns = Math.max(
    20,
    ...series1.map((p) => p.cumulative),
    ...series2.map((p) => p.cumulative)
  );
  // Clean rounded Y-axis ceiling (multiple of 10 or 20)
  const yStep = rawMaxRuns <= 40 ? 10 : rawMaxRuns <= 100 ? 20 : 25;
  const yMax = Math.ceil(rawMaxRuns / yStep) * yStep;

  const svgW = 560;
  const svgH = 224;
  const padL = 42;
  const padR = 20;
  const padT = 18;
  const padB = 34;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const xAt = (over) => padL + (over / totalOversAxis) * plotW;
  const yAt = (runs) => padT + plotH - (runs / yMax) * plotH;

  const buildPath = (series) =>
    series.map((p, i) => `${i === 0 ? 'M' : 'L'} ${xAt(p.over)} ${yAt(p.cumulative)}`).join(' ');

  const yTicks = [];
  for (let v = 0; v <= yMax; v += yStep) {
    yTicks.push(v);
  }

  const xTicks = [];
  for (let ov = 0; ov <= totalOversAxis; ov += 1) {
    xTicks.push(ov);
  }

  // Only show tooltip for real overs present in either series
  const activePoint1 = hoveredOver !== null ? series1.find((p) => p.over === hoveredOver) : null;
  const activePoint2 = hoveredOver !== null ? series2.find((p) => p.over === hoveredOver) : null;
  const tooltipX = hoveredOver !== null ? xAt(hoveredOver) : 0;

  return (
    <div className="space-y-3">
      {/* Legend with real team names & current totals */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-5">
          <span className="inline-flex items-center gap-2 font-semibold" style={{ color: 'var(--kb-ink)' }}>
            <span className="h-0.5 w-4 rounded-full" style={{ backgroundColor: 'var(--kb-brand-ink)' }} />
            <span>{team1Name}</span>
            {inn1 && (
              <span className="tabular-nums font-normal" style={{ color: 'var(--kb-ink-3)' }}>
                {inn1.runs}/{inn1.wickets} ({inn1.overs})
              </span>
            )}
          </span>

          <span className="inline-flex items-center gap-2 font-semibold" style={{ color: 'var(--kb-ink)' }}>
            <span
              className="h-0.5 w-4 rounded-full"
              style={{ backgroundColor: 'var(--kb-gold)' }}
            />
            <span>{team2Name}</span>
            {inn2 ? (
              <span className="tabular-nums font-normal" style={{ color: 'var(--kb-ink-3)' }}>
                {inn2.runs}/{inn2.wickets} ({inn2.overs})
              </span>
            ) : (
              <span className="font-normal" style={{ color: 'var(--kb-ink-3)' }}>
                (Yet to bat)
              </span>
            )}
          </span>
        </div>

        <span className="inline-flex items-center gap-1.5 text-[11px]" style={{ color: 'var(--kb-ink-3)' }}>
          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: 'var(--kb-out-solid)' }} />
          <span>Wicket over</span>
        </span>
      </div>

      {/* Responsive Interactive SVG Line Chart */}
      <div className="relative w-full">
        <svg
          viewBox={`0 0 ${svgW} ${svgH}`}
          className="h-56 w-full select-none"
          role="img"
          aria-label={`Cumulative runs comparison between ${team1Name} and ${team2Name}`}
          onMouseLeave={() => setHoveredOver(null)}
        >
          {/* Horizontal gridlines + Y labels */}
          {yTicks.map((val) => {
            const y = yAt(val);
            return (
              <g key={val}>
                <line
                  x1={padL}
                  y1={y}
                  x2={svgW - padR}
                  y2={y}
                  stroke="var(--kb-rule)"
                  strokeDasharray={val === 0 ? undefined : '3 3'}
                  strokeWidth="1"
                />
                <text
                  x={padL - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  fontSize="10"
                  fill="var(--kb-ink-3)"
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {val}
                </text>
              </g>
            );
          })}

          {/* X-axis over labels */}
          {xTicks.map((ov) => (
            <text
              key={ov}
              x={xAt(ov)}
              y={svgH - 10}
              textAnchor="middle"
              fontSize="10"
              fontWeight="600"
              fill="var(--kb-ink-3)"
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {ov === 0 ? '0' : `Ov ${ov}`}
            </text>
          ))}

          {/* Team 1 cumulative line */}
          {series1.length > 1 && (
            <path
              d={buildPath(series1)}
              fill="none"
              stroke="var(--kb-brand-ink)"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="kb-chart-line"
            />
          )}

          {/* Team 2 cumulative line (only plotted when real innings 2 data exists) */}
          {series2.length > 1 && (
            <path
              d={buildPath(series2)}
              fill="none"
              stroke="var(--kb-gold)"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="kb-chart-line"
            />
          )}

          {/* Vertical hover crosshair */}
          {hoveredOver !== null && (activePoint1 || activePoint2) && (
            <line
              x1={tooltipX}
              y1={padT}
              x2={tooltipX}
              y2={padT + plotH}
              stroke="var(--kb-rule-strong)"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
          )}

          {/* Team 1 points */}
          {series1.slice(1).map((p) => (
            <circle
              key={`t1-${p.over}`}
              cx={xAt(p.over)}
              cy={yAt(p.cumulative)}
              r={hoveredOver === p.over ? 5.5 : p.wickets > 0 ? 4.5 : 3}
              fill={p.wickets > 0 ? 'var(--kb-out-solid)' : 'var(--kb-brand-ink)'}
              stroke="var(--kb-paper)"
              strokeWidth="1.5"
            />
          ))}

          {/* Team 2 points */}
          {series2.slice(1).map((p) => (
            <circle
              key={`t2-${p.over}`}
              cx={xAt(p.over)}
              cy={yAt(p.cumulative)}
              r={hoveredOver === p.over ? 5.5 : p.wickets > 0 ? 4.5 : 3}
              fill={p.wickets > 0 ? 'var(--kb-out-solid)' : 'var(--kb-gold)'}
              stroke="var(--kb-paper)"
              strokeWidth="1.5"
            />
          ))}

          {/* Invisible hit columns for smooth interactive hover & tap */}
          {xTicks.slice(1).map((ov) => {
            const hasPoint =
              series1.some((p) => p.over === ov) || series2.some((p) => p.over === ov);
            if (!hasPoint) return null;
            const colW = plotW / totalOversAxis;
            return (
              <rect
                key={`hit-${ov}`}
                x={xAt(ov) - colW / 2}
                y={padT}
                width={colW}
                height={plotH}
                fill="transparent"
                onMouseEnter={() => setHoveredOver(ov)}
                onClick={() => setHoveredOver((prev) => (prev === ov ? null : ov))}
              />
            );
          })}
        </svg>

        {/* Interactive Tooltip */}
        {hoveredOver !== null && (activePoint1 || activePoint2) && (
          <div
            role="status"
            className="pointer-events-none absolute top-2 z-10 min-w-[160px] rounded-md border px-3 py-2 text-[11px] tabular-nums"
            style={{
              backgroundColor: 'var(--kb-paper)',
              borderColor: 'var(--kb-rule-strong)',
              boxShadow: 'var(--kb-pop-shadow)',
              left: hoveredOver > totalOversAxis / 2 ? undefined : `calc(${(tooltipX / svgW) * 100}% + 10px)`,
              right: hoveredOver > totalOversAxis / 2 ? `calc(${100 - (tooltipX / svgW) * 100}% + 10px)` : undefined
            }}
          >
            <p className="mb-1 text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--kb-ink-3)' }}>
              After Over {hoveredOver}
            </p>
            {activePoint1 && (
              <div className="flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-1.5 font-medium" style={{ color: 'var(--kb-ink-2)' }}>
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: 'var(--kb-brand-ink)' }} />
                  {team1Name}
                </span>
                <strong style={{ color: 'var(--kb-ink)' }}>
                  {activePoint1.cumulative}
                  {activePoint1.wickets > 0 ? ` (${activePoint1.wickets}W)` : ''}
                </strong>
              </div>
            )}
            {activePoint2 && (
              <div className="mt-1 flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-1.5 font-medium" style={{ color: 'var(--kb-ink-2)' }}>
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: 'var(--kb-gold)' }} />
                  {team2Name}
                </span>
                <strong style={{ color: 'var(--kb-ink)' }}>
                  {activePoint2.cumulative}
                  {activePoint2.wickets > 0 ? ` (${activePoint2.wickets}W)` : ''}
                </strong>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
