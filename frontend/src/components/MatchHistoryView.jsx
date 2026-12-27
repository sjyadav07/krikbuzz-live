import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Calendar,
  ChevronRight,
  History,
  Loader2,
  Trophy
} from 'lucide-react';
import { api } from '../lib/api.js';

function formatMatchDate(iso) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString([], {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return '—';
  }
}

function getCrest(shortName = '') {
  const c = String(shortName).toUpperCase();
  if (c === 'AUS') return { bg: '#c27c1e', fg: '#fff9eb' };
  if (c === 'IND') return { bg: '#263b4d', fg: '#f4f6f8' };
  return { bg: '#1b7a57', fg: '#f7f5ee' };
}

function getBallChip(ball) {
  if (ball.isWicket) return { text: 'W', bg: 'var(--kb-out-solid)', border: 'var(--kb-out-solid)', fg: '#ffffff' };
  if (ball.isSix) return { text: '6', bg: 'var(--kb-gold-solid)', border: 'var(--kb-gold-solid)', fg: '#ffffff' };
  if (ball.isFour) return { text: '4', bg: 'var(--kb-brand)', border: 'var(--kb-brand)', fg: '#ffffff' };
  if (ball.extraType === 'wide') return { text: ball.totalRuns > 1 ? `${ball.totalRuns}Wd` : 'Wd', bg: 'var(--kb-tint-soft)', border: 'var(--kb-rule-strong)', fg: 'var(--kb-ink-2)' };
  if (ball.extraType === 'noball') return { text: ball.totalRuns > 1 ? `${ball.totalRuns}Nb` : 'Nb', bg: 'var(--kb-tint-soft)', border: 'var(--kb-rule-strong)', fg: 'var(--kb-ink-2)' };
  if (ball.totalRuns === 0) return { text: '•', bg: 'transparent', border: 'var(--kb-rule-strong)', fg: 'var(--kb-ink-3)' };
  return { text: String(ball.totalRuns), bg: 'var(--kb-paper)', border: 'var(--kb-rule-strong)', fg: 'var(--kb-ink)' };
}

export function MatchHistoryView({ matchId, refreshSignal = 0 }) {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selectedCycle, setSelectedCycle] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [detailTab, setDetailTab] = useState('scorecard'); // 'scorecard' | 'commentary'

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    api
      .getHistory(matchId, 50)
      .then((res) => {
        if (!active) return;
        setRecords(res.history || []);
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || 'Could not load match history.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [matchId, refreshSignal]);

  const openDetails = async (cycle) => {
    setSelectedCycle(cycle);
    setDetail(null);
    setDetailError('');
    setDetailTab('scorecard');
    setDetailLoading(true);

    try {
      const res = await api.getHistoryDetail(matchId, cycle);
      setDetail(res.match || null);
    } catch (err) {
      setDetailError(err.message || 'Failed to load match details.');
    } finally {
      setDetailLoading(false);
    }
  };

  const closeDetails = () => {
    setSelectedCycle(null);
    setDetail(null);
    setDetailError('');
  };

  // DETAIL VIEW
  if (selectedCycle !== null) {
    return (
      <div className="space-y-6">
        <button
          type="button"
          onClick={closeDetails}
          className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.08em] transition-opacity hover:opacity-80"
          style={{ color: 'var(--kb-brand-ink)' }}
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
          <span>Back to Match History</span>
        </button>

        {detailLoading && (
          <div className="flex items-center justify-center gap-2 border-y py-14 text-xs" style={{ borderColor: 'var(--kb-rule)', color: 'var(--kb-ink-3)' }}>
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Loading archived scorecard…</span>
          </div>
        )}

        {detailError && (
          <div
            role="alert"
            className="border-l-4 py-2 pl-4 text-xs font-medium"
            style={{ borderColor: 'var(--kb-out-solid)', color: 'var(--kb-out)' }}
          >
            {detailError}
          </div>
        )}

        {detail && (
          <div className="space-y-7">
            {/* Official Archived Result Header */}
            <section
              className="overflow-hidden rounded-lg border"
              style={{ borderColor: 'var(--kb-rule)', backgroundColor: 'var(--kb-paper)' }}
            >
              <div
                className="px-5 py-4 text-white"
                style={{ backgroundColor: 'var(--kb-stadium)' }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-[0.14em]">
                  <span style={{ color: 'var(--kb-stadium-gold)' }}>
                    Archived Match · Cycle #{detail.cycle}
                  </span>
                  <span className="inline-flex items-center gap-1 text-white/70">
                    <Calendar className="h-3 w-3" strokeWidth={1.65} />
                    {formatMatchDate(detail.endedAt)}
                  </span>
                </div>

                <h2 className="font-display mt-1.5 text-xl font-extrabold sm:text-2xl">
                  {detail.title}
                </h2>
                <p className="mt-1 inline-flex items-center gap-1.5 text-sm font-semibold" style={{ color: '#6ee7b7' }}>
                  <Trophy className="h-4 w-4" strokeWidth={1.65} />
                  <span>{detail.result}</span>
                </p>
              </div>

              <div className="grid grid-cols-1 divide-y sm:grid-cols-2 sm:divide-x sm:divide-y-0" style={{ borderColor: 'var(--kb-rule)' }}>
                {(detail.innings || []).map((inn) => {
                  const isWinner =
                    detail.outcomeType === 'victory' &&
                    detail.winner &&
                    detail.winner.toLowerCase() === String(inn.battingTeam || '').toLowerCase();
                  const crest = getCrest(inn.battingTeamShort);
                  return (
                    <div
                      key={inn.innings}
                      className="flex items-center justify-between gap-3 px-5 py-4"
                      style={{
                        borderColor: 'var(--kb-rule)',
                        backgroundColor: isWinner ? 'var(--kb-brand-soft)' : 'transparent'
                      }}
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className="font-display inline-flex h-8 w-8 items-center justify-center rounded-full text-[10px] font-extrabold"
                          style={{ backgroundColor: crest.bg, color: crest.fg }}
                        >
                          {inn.battingTeamShort}
                        </span>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-display text-sm font-bold" style={{ color: 'var(--kb-ink)' }}>
                              {inn.battingTeam}
                            </span>
                            {isWinner && (
                              <span
                                className="rounded-sm px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white"
                                style={{ backgroundColor: 'var(--kb-brand)' }}
                              >
                                Winner
                              </span>
                            )}
                          </div>
                          <p className="text-[11px]" style={{ color: 'var(--kb-ink-3)' }}>
                            Innings {inn.innings} · RR {Number(inn.runRate || 0).toFixed(2)}
                          </p>
                        </div>
                      </div>
                      <div className="text-right tabular-nums">
                        <p className="font-display text-2xl font-extrabold" style={{ color: 'var(--kb-ink)' }}>
                          {inn.runs}/{inn.wickets}
                        </p>
                        <p className="text-[11px]" style={{ color: 'var(--kb-ink-3)' }}>
                          ({inn.overs} ov)
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Innings Summaries if saved */}
            {detail.inningsSummaries?.length > 0 && (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {detail.inningsSummaries.map((sum) => (
                  <div
                    key={sum.innings}
                    className="border-l-2 py-1 pl-4"
                    style={{ borderColor: 'var(--kb-brand)' }}
                  >
                    <p className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.12em]" style={{ color: 'var(--kb-brand-ink)' }}>
                      <Award className="h-3.5 w-3.5" strokeWidth={1.65} />
                      Innings {sum.innings} Highlights · {sum.battingTeam}
                    </p>
                    <ul className="mt-2 space-y-1 text-xs leading-relaxed" style={{ color: 'var(--kb-ink-2)' }}>
                      {(sum.highlights || []).map((line, i) => (
                        <li key={i}>
                          <strong className="mr-1.5" style={{ color: 'var(--kb-brand-ink)' }}>{i + 1}.</strong>
                          {line}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}

            {/* Sub-tabs: Scorecard | Commentary */}
            <div className="flex border-b" style={{ borderColor: 'var(--kb-rule)' }}>
              {[
                { id: 'scorecard', label: 'Scorecard' },
                { id: 'commentary', label: `Ball-by-Ball (${detail.balls?.length || 0})` }
              ].map((t) => {
                const active = detailTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setDetailTab(t.id)}
                    className="-mb-px border-b-2 px-4 py-2.5 text-xs font-bold uppercase tracking-[0.08em] transition-colors"
                    style={{
                      borderColor: active ? 'var(--kb-brand)' : 'transparent',
                      color: active ? 'var(--kb-brand-ink)' : 'var(--kb-ink-3)'
                    }}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>

            {detailTab === 'scorecard' && (
              <div className="space-y-8">
                {(detail.innings || []).map((inn) => (
                  <div key={inn.innings} className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
                    <div>
                      <h3 className="mb-2 border-b-2 pb-1.5 font-display text-sm font-extrabold uppercase tracking-wider" style={{ borderColor: 'var(--kb-ink)', color: 'var(--kb-ink)' }}>
                        {inn.battingTeam} Batting · {inn.runs}/{inn.wickets} ({inn.overs})
                      </h3>
                      <div className="overflow-x-auto">
                        <table className="w-full min-w-[360px] text-left text-xs">
                          <thead className="border-b text-[10px] font-bold uppercase tracking-[0.1em]" style={{ borderColor: 'var(--kb-rule)', color: 'var(--kb-ink-3)' }}>
                            <tr>
                              <th className="py-2 pr-3">Batter</th>
                              <th className="px-2 py-2 text-right">R</th>
                              <th className="px-2 py-2 text-right">B</th>
                              <th className="px-2 py-2 text-right">4s</th>
                              <th className="px-2 py-2 text-right">6s</th>
                              <th className="py-2 pl-2 text-right">SR</th>
                            </tr>
                          </thead>
                          <tbody>
                            {(inn.batters || []).map((b) => (
                              <tr key={b.name} className="border-b" style={{ borderColor: 'var(--kb-rule)' }}>
                                <td className="py-2 pr-3">
                                  <p className="font-semibold" style={{ color: 'var(--kb-ink)' }}>{b.name}</p>
                                  <p className="text-[11px]" style={{ color: 'var(--kb-ink-3)' }}>{b.dismissal}</p>
                                </td>
                                <td className="px-2 py-2 text-right font-bold tabular-nums" style={{ color: 'var(--kb-ink)' }}>{b.runs}</td>
                                <td className="px-2 py-2 text-right tabular-nums" style={{ color: 'var(--kb-ink-2)' }}>{b.balls}</td>
                                <td className="px-2 py-2 text-right tabular-nums" style={{ color: 'var(--kb-ink-2)' }}>{b.fours}</td>
                                <td className="px-2 py-2 text-right tabular-nums" style={{ color: 'var(--kb-ink-2)' }}>{b.sixes}</td>
                                <td className="py-2 pl-2 text-right tabular-nums" style={{ color: 'var(--kb-ink-2)' }}>{b.strikeRate}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      <p className="mt-2 text-xs tabular-nums" style={{ color: 'var(--kb-ink-3)' }}>
                        Extras: <strong style={{ color: 'var(--kb-ink)' }}>{inn.extras?.total ?? 0}</strong>{' '}
                        (wd {inn.extras?.wides ?? 0}, nb {inn.extras?.noBalls ?? 0}, b {inn.extras?.byes ?? 0}, lb {inn.extras?.legByes ?? 0})
                      </p>
                    </div>

                    <div>
                      <h3 className="mb-2 border-b-2 pb-1.5 font-display text-sm font-extrabold uppercase tracking-wider" style={{ borderColor: 'var(--kb-ink)', color: 'var(--kb-ink)' }}>
                        {inn.bowlingTeam} Bowling
                      </h3>
                      <div className="overflow-x-auto">
                        <table className="w-full min-w-[280px] text-left text-xs">
                          <thead className="border-b text-[10px] font-bold uppercase tracking-[0.1em]" style={{ borderColor: 'var(--kb-rule)', color: 'var(--kb-ink-3)' }}>
                            <tr>
                              <th className="py-2 pr-3">Bowler</th>
                              <th className="px-2 py-2 text-right">O</th>
                              <th className="px-2 py-2 text-right">R</th>
                              <th className="px-2 py-2 text-right">W</th>
                              <th className="py-2 pl-2 text-right">Econ</th>
                            </tr>
                          </thead>
                          <tbody>
                            {(inn.bowlers || []).map((bw) => (
                              <tr key={bw.name} className="border-b" style={{ borderColor: 'var(--kb-rule)' }}>
                                <td className="py-2 pr-3 font-semibold" style={{ color: 'var(--kb-ink)' }}>{bw.name}</td>
                                <td className="px-2 py-2 text-right tabular-nums" style={{ color: 'var(--kb-ink-2)' }}>{bw.overs}</td>
                                <td className="px-2 py-2 text-right tabular-nums" style={{ color: 'var(--kb-ink-2)' }}>{bw.runs}</td>
                                <td className="px-2 py-2 text-right font-bold tabular-nums" style={{ color: bw.wickets > 0 ? 'var(--kb-out)' : 'var(--kb-ink)' }}>{bw.wickets}</td>
                                <td className="py-2 pl-2 text-right tabular-nums" style={{ color: 'var(--kb-ink-2)' }}>{bw.economy}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      {inn.fallOfWickets?.length > 0 && (
                        <div className="mt-4 text-xs" style={{ color: 'var(--kb-ink-3)' }}>
                          <span className="font-semibold" style={{ color: 'var(--kb-ink-2)' }}>Fall of wickets: </span>
                          {inn.fallOfWickets.map((f) => `${f.score} (${f.player}, ${f.overs})`).join(' · ')}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {detailTab === 'commentary' && (
              <div>
                {!detail.balls?.length ? (
                  <p className="border-b py-10 text-center text-xs" style={{ borderColor: 'var(--kb-rule)', color: 'var(--kb-ink-3)' }}>
                    Ball-by-ball commentary is no longer available for this archived match.
                  </p>
                ) : (
                  <ul>
                    {[...detail.balls].sort((a, b) => b.seq - a.seq).map((ball) => {
                      const chip = getBallChip(ball);
                      return (
                        <li
                          key={ball.seq}
                          className="flex items-start gap-3.5 border-b py-3 last:border-b-0"
                          style={{
                            borderColor: 'var(--kb-rule)',
                            backgroundColor: ball.isWicket ? 'var(--kb-out-soft)' : 'transparent',
                            paddingLeft: ball.isWicket ? '0.65rem' : undefined,
                            paddingRight: ball.isWicket ? '0.65rem' : undefined
                          }}
                        >
                          <div className="flex w-16 shrink-0 items-center gap-2 pt-0.5">
                            <span className="text-xs tabular-nums" style={{ color: 'var(--kb-ink-3)' }}>
                              {ball.overDisplay}
                            </span>
                            <span
                              className="font-display inline-flex h-6 min-w-6 items-center justify-center rounded-sm border px-1 text-[11px] font-bold"
                              style={{ backgroundColor: chip.bg, borderColor: chip.border, color: chip.fg }}
                            >
                              {chip.text}
                            </span>
                          </div>
                          <div className="min-w-0 flex-1 text-xs">
                            <p className="font-semibold" style={{ color: 'var(--kb-ink)' }}>
                              Inn {ball.innings} · {ball.bowler} to {ball.striker}
                            </p>
                            <p className="mt-0.5 leading-relaxed" style={{ color: 'var(--kb-ink-2)' }}>
                              {ball.commentary}
                            </p>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  // LIST VIEW
  return (
    <div className="space-y-5">
      <div
        className="flex flex-wrap items-baseline justify-between gap-2 border-b-2 pb-2"
        style={{ borderColor: 'var(--kb-ink)' }}
      >
        <div className="flex items-center gap-2">
          <History className="h-4 w-4" strokeWidth={1.65} style={{ color: 'var(--kb-brand-ink)' }} />
          <h2 className="font-display text-xl font-extrabold tracking-tight" style={{ color: 'var(--kb-ink)' }}>
            Match History
          </h2>
        </div>
        <span className="text-xs tabular-nums" style={{ color: 'var(--kb-ink-3)' }}>
          {records.length} completed {records.length === 1 ? 'match' : 'matches'}
        </span>
      </div>

      {loading && (
        <div className="flex items-center justify-center gap-2 border-b py-12 text-xs" style={{ borderColor: 'var(--kb-rule)', color: 'var(--kb-ink-3)' }}>
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Loading completed matches…</span>
        </div>
      )}

      {!loading && error && (
        <div
          role="alert"
          className="border-l-4 py-2 pl-4 text-xs font-medium"
          style={{ borderColor: 'var(--kb-out-solid)', color: 'var(--kb-out)' }}
        >
          {error}
        </div>
      )}

      {!loading && !error && records.length === 0 && (
        <div className="border-b py-14 text-center" style={{ borderColor: 'var(--kb-rule)' }}>
          <History className="mx-auto h-6 w-6 opacity-35" strokeWidth={1.65} style={{ color: 'var(--kb-ink-3)' }} />
          <p className="font-display mt-3 text-base font-bold" style={{ color: 'var(--kb-ink)' }}>
            No completed matches yet
          </p>
          <p className="mt-1 text-xs" style={{ color: 'var(--kb-ink-3)' }}>
            Finished matches are archived here automatically when the final ball is bowled.
          </p>
        </div>
      )}

      {!loading && !error && records.length > 0 && (
        <div className="divide-y border-b" style={{ borderColor: 'var(--kb-rule)' }}>
          {records.map((rec) => {
            const inn1 = rec.innings?.[0];
            const inn2 = rec.innings?.[1];
            return (
              <article
                key={rec.id}
                className="flex flex-col gap-4 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2 text-[11px]" style={{ color: 'var(--kb-ink-3)' }}>
                    <span className="font-bold uppercase tracking-wider" style={{ color: 'var(--kb-ink-2)' }}>
                      Match #{rec.cycle}
                    </span>
                    <span>·</span>
                    <span>{formatMatchDate(rec.endedAt)}</span>
                    <span>·</span>
                    <span>{rec.oversPerInnings} ov</span>
                  </div>

                  {/* Teams & Scores */}
                  <div className="flex flex-wrap items-center gap-x-6 gap-y-1.5 text-sm tabular-nums">
                    {[inn1, inn2].filter(Boolean).map((inn) => {
                      const isWinner =
                        rec.outcomeType === 'victory' &&
                        rec.winner &&
                        rec.winner.toLowerCase() === String(inn.battingTeam || '').toLowerCase();
                      const crest = getCrest(inn.battingTeamShort);
                      return (
                        <div key={inn.innings} className="inline-flex items-center gap-2">
                          <span
                            className="font-display inline-flex h-6 w-6 items-center justify-center rounded-full text-[9px] font-extrabold"
                            style={{ backgroundColor: crest.bg, color: crest.fg }}
                          >
                            {inn.battingTeamShort}
                          </span>
                          <span
                            className={isWinner ? 'font-bold' : 'font-medium'}
                            style={{ color: isWinner ? 'var(--kb-ink)' : 'var(--kb-ink-2)' }}
                          >
                            {inn.battingTeam}{' '}
                            <strong className="font-display">{inn.runs}/{inn.wickets}</strong>{' '}
                            <span className="text-xs" style={{ color: 'var(--kb-ink-3)' }}>
                              ({inn.overs})
                            </span>
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  {/* Official Result Line */}
                  <p className="inline-flex items-center gap-1.5 text-xs font-semibold" style={{ color: rec.outcomeType === 'victory' ? 'var(--kb-brand-ink)' : 'var(--kb-gold)' }}>
                    <Trophy className="h-3.5 w-3.5 shrink-0" strokeWidth={1.65} />
                    <span>{rec.result}</span>
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => openDetails(rec.cycle)}
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-sm border px-4 py-2 text-xs font-bold uppercase tracking-wider transition-colors"
                  style={{
                    borderColor: 'var(--kb-rule-strong)',
                    color: 'var(--kb-ink)',
                    backgroundColor: 'var(--kb-paper)'
                  }}
                >
                  <span>View Details</span>
                  <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                </button>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
