import { useEffect, useMemo, useState } from 'react';
import { Award, CheckCircle2, Equal, FileText, MinusCircle, Trophy, X } from 'lucide-react';

const AUTO_DISMISS_MS = 15_000;
const EXIT_ANIMATION_MS = 240;

// Subtle deterministic ribbon set (gold, emerald, warm ivory) — short & tasteful
const CONFETTI_PIECES = [
  { left: '6%', delay: '0ms', duration: '2100ms', drift: '18px', rot: '260deg', color: '#e0a642', w: 6, h: 12 },
  { left: '12%', delay: '120ms', duration: '2350ms', drift: '-14px', rot: '-210deg', color: '#2ea879', w: 5, h: 10 },
  { left: '19%', delay: '60ms', duration: '2200ms', drift: '22px', rot: '300deg', color: '#f7f5ee', w: 5, h: 11 },
  { left: '25%', delay: '220ms', duration: '2050ms', drift: '-18px', rot: '-250deg', color: '#e0a642', w: 7, h: 11 },
  { left: '32%', delay: '90ms', duration: '2400ms', drift: '12px', rot: '190deg', color: '#47c995', w: 5, h: 9 },
  { left: '38%', delay: '180ms', duration: '2150ms', drift: '-20px', rot: '-290deg', color: '#f7f5ee', w: 6, h: 10 },
  { left: '44%', delay: '30ms', duration: '2300ms', drift: '16px', rot: '240deg', color: '#e0a642', w: 6, h: 12 },
  { left: '51%', delay: '160ms', duration: '2100ms', drift: '-12px', rot: '-220deg', color: '#2ea879', w: 5, h: 11 },
  { left: '57%', delay: '70ms', duration: '2450ms', drift: '24px', rot: '310deg', color: '#f6d28b', w: 6, h: 10 },
  { left: '63%', delay: '250ms', duration: '2180ms', drift: '-16px', rot: '-270deg', color: '#f7f5ee', w: 5, h: 12 },
  { left: '69%', delay: '110ms', duration: '2280ms', drift: '14px', rot: '210deg', color: '#e0a642', w: 6, h: 10 },
  { left: '75%', delay: '40ms', duration: '2120ms', drift: '-22px', rot: '-260deg', color: '#47c995', w: 5, h: 11 },
  { left: '81%', delay: '190ms', duration: '2360ms', drift: '18px', rot: '280deg', color: '#f7f5ee', w: 6, h: 11 },
  { left: '88%', delay: '100ms', duration: '2200ms', drift: '-14px', rot: '-240deg', color: '#e0a642', w: 7, h: 10 },
  { left: '94%', delay: '150ms', duration: '2300ms', drift: '-20px', rot: '-200deg', color: '#2ea879', w: 5, h: 12 },
  { left: '16%', delay: '280ms', duration: '2220ms', drift: '10px', rot: '230deg', color: '#f6d28b', w: 5, h: 9 },
  { left: '48%', delay: '240ms', duration: '2180ms', drift: '20px', rot: '250deg', color: '#f7f5ee', w: 5, h: 10 },
  { left: '72%', delay: '270ms', duration: '2320ms', drift: '-10px', rot: '-230deg', color: '#e0a642', w: 6, h: 11 }
];

/**
 * Strictly parses the backend-provided official `scoreboard.result` string.
 * Never calculates or invents a winner independently.
 */
export function parseOfficialResult(resultText) {
  const raw = String(resultText || '').trim();
  if (!raw) {
    return {
      kind: 'no_result',
      heading: 'No Result',
      winnerName: null,
      marginText: null,
      officialText: 'Match ended with no official result recorded.'
    };
  }

  const wonMatch = raw.match(/^(.+?)\s+won\s+by\s+(.+)$/i);
  if (wonMatch) {
    return {
      kind: 'victory',
      heading: 'Victory',
      winnerName: wonMatch[1].trim(),
      marginText: `Won by ${wonMatch[2].trim().replace(/\.$/, '')}`,
      officialText: raw
    };
  }

  if (/\btied?\b/i.test(raw)) {
    return {
      kind: 'tie',
      heading: 'Match Tied',
      winnerName: null,
      marginText: null,
      officialText: raw
    };
  }

  if (/\bdraw(n)?\b/i.test(raw)) {
    return {
      kind: 'draw',
      heading: 'Match Drawn',
      winnerName: null,
      marginText: null,
      officialText: raw
    };
  }

  return {
    kind: 'no_result',
    heading: 'No Result',
    winnerName: null,
    marginText: null,
    officialText: raw
  };
}

function getCrestStyle(shortName = '') {
  const c = String(shortName).toUpperCase();
  if (c === 'AUS') return { bg: '#c27c1e', fg: '#fff9eb' };
  if (c === 'IND') return { bg: '#263b4d', fg: '#f4f6f8' };
  return { bg: '#1b7a57', fg: '#f7f5ee' };
}

function isTeamWinner(parsed, inningsObj) {
  if (parsed.kind !== 'victory' || !parsed.winnerName || !inningsObj) return false;
  return parsed.winnerName.toLowerCase() === String(inningsObj.battingTeam || '').trim().toLowerCase();
}

export function VictoryModal({ scoreboard, summaries, isOpen, onClose, onViewScorecard, onViewCommentary }) {
  const parsed = useMemo(() => parseOfficialResult(scoreboard?.result), [scoreboard?.result]);
  const [rendered, setRendered] = useState(isOpen);
  const [closing, setClosing] = useState(false);

  // Sync smooth mount/unmount transitions
  useEffect(() => {
    if (isOpen) {
      setRendered(true);
      setClosing(false);
    } else if (rendered) {
      setClosing(true);
      const t = setTimeout(() => {
        setRendered(false);
        setClosing(false);
      }, EXIT_ANIMATION_MS);
      return () => clearTimeout(t);
    }
  }, [isOpen, rendered]);

  // Auto-dismiss after ~9 seconds (never prevents manual close)
  useEffect(() => {
    if (!isOpen) return;
    const autoTimer = setTimeout(() => {
      onClose();
    }, AUTO_DISMISS_MS);
    return () => clearTimeout(autoTimer);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  if (!rendered || !scoreboard || scoreboard.status !== 'completed') return null;

  const inn1 = scoreboard.innings?.[0] || null;
  const inn2 = scoreboard.innings?.[1] || null;
  const mergedSummaries =
    summaries?.length > 0 ? summaries : scoreboard.inningsSummaries || [];
  const showConfetti = parsed.kind === 'victory' && !closing;

  const Icon =
    parsed.kind === 'victory'
      ? Trophy
      : parsed.kind === 'tie' || parsed.kind === 'draw'
        ? Equal
        : MinusCircle;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="victory-heading"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className={`${closing ? 'animate-fade-out' : 'animate-fade'} fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-[2px]`}
    >
      <div
        className={`${closing ? 'animate-victory-panel-out' : 'animate-victory-panel'} relative w-full max-w-xl overflow-hidden rounded-xl border`}
        style={{
          backgroundColor: 'var(--kb-paper)',
          borderColor: 'var(--kb-rule-strong)',
          boxShadow: 'var(--kb-pop-shadow)'
        }}
      >
        {/* Top Stadium Broadcast Celebration Band */}
        <div
          className="relative overflow-hidden px-6 pb-7 pt-6 text-center text-white"
          style={{ backgroundColor: 'var(--kb-stadium)' }}
        >
          {/* Short, subtle confetti ribbons for team victories only */}
          {showConfetti && (
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
              {CONFETTI_PIECES.map((p, idx) => (
                <span
                  key={idx}
                  className="kb-confetti-piece absolute top-0 rounded-[1px]"
                  style={{
                    left: p.left,
                    width: `${p.w}px`,
                    height: `${p.h}px`,
                    backgroundColor: p.color,
                    animationDelay: p.delay,
                    animationDuration: p.duration,
                    '--kb-drift': p.drift,
                    '--kb-rot': p.rot
                  }}
                />
              ))}
            </div>
          )}

          {/* Close button */}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close match result"
            className="absolute right-3.5 top-3.5 z-10 inline-flex h-8 w-8 items-center justify-center rounded-full border text-white/75 transition-colors hover:bg-white/10 hover:text-white"
            style={{ borderColor: 'var(--kb-stadium-line)' }}
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>

          {/* Match Completed Indicator */}
          <div className="relative z-10 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em]"
            style={{
              borderColor: 'rgba(224, 166, 66, 0.45)',
              backgroundColor: 'rgba(224, 166, 66, 0.14)',
              color: '#f6d28b'
            }}
          >
            <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.85} />
            <span>Match Completed</span>
          </div>

          {/* Animated Trophy / Outcome Emblem */}
          <div className="relative z-10 mt-5 flex justify-center">
            <div
              className="animate-trophy-enter inline-flex h-16 w-16 items-center justify-center rounded-full border"
              style={{
                borderColor:
                  parsed.kind === 'victory'
                    ? 'rgba(224, 166, 66, 0.55)'
                    : 'rgba(247, 245, 238, 0.25)',
                backgroundColor:
                  parsed.kind === 'victory'
                    ? 'rgba(224, 166, 66, 0.16)'
                    : 'rgba(247, 245, 238, 0.08)',
                color:
                  parsed.kind === 'victory' ? '#e5b156' : '#f7f5ee'
              }}
            >
              <Icon className="h-8 w-8" strokeWidth={1.6} />
            </div>
          </div>

          {/* Large Heading & Official Result */}
          <div className="relative z-10 mt-4">
            <h2
              id="victory-heading"
              className="font-display text-3xl font-extrabold uppercase tracking-[0.06em] text-white sm:text-4xl"
            >
              {parsed.heading}
            </h2>

            {parsed.kind === 'victory' ? (
              <>
                <p
                  className="font-display mt-1.5 text-xl font-bold tracking-tight sm:text-2xl"
                  style={{ color: '#e5b156' }}
                >
                  {parsed.winnerName}
                </p>
                <p className="mt-1 text-sm font-medium text-white/85">
                  {parsed.marginText}
                </p>
              </>
            ) : (
              <p className="mt-2 text-sm font-medium text-white/80">
                {parsed.officialText}
              </p>
            )}
          </div>
        </div>

        {/* Subtle 9s auto-dismiss progress hairline */}
        {!closing && (
          <div className="h-[3px] w-full overflow-hidden" style={{ backgroundColor: 'var(--kb-stadium-line)' }}>
            <div
              className="kb-victory-timer-bar h-full w-full"
              style={{ backgroundColor: 'var(--kb-stadium-gold)' }}
            />
          </div>
        )}

        {/* Final Scores Comparison */}
        <div className="p-5 sm:p-6">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {[inn1, inn2].filter(Boolean).map((inn) => {
              const winner = isTeamWinner(parsed, inn);
              const crest = getCrestStyle(inn.battingTeamShort);
              return (
                <div
                  key={inn.innings}
                  className="rounded-lg border p-3.5"
                  style={{
                    backgroundColor: winner ? 'var(--kb-brand-soft)' : 'var(--kb-tint-soft)',
                    borderColor: winner ? 'var(--kb-brand)' : 'var(--kb-rule)',
                    borderTopWidth: winner ? '3px' : '1px'
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className="font-display inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[10px] font-extrabold"
                        style={{ backgroundColor: crest.bg, color: crest.fg }}
                      >
                        {inn.battingTeamShort}
                      </span>
                      <span className="font-display text-sm font-bold" style={{ color: 'var(--kb-ink)' }}>
                        {inn.battingTeam}
                      </span>
                    </div>
                    {winner && (
                      <span
                        className="rounded-sm px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white"
                        style={{ backgroundColor: 'var(--kb-brand)' }}
                      >
                        Winner
                      </span>
                    )}
                  </div>

                  <div className="mt-2.5 flex items-baseline justify-between tabular-nums">
                    <span className="font-display text-2xl font-extrabold" style={{ color: 'var(--kb-ink)' }}>
                      {inn.runs}/{inn.wickets}
                    </span>
                    <span className="text-xs font-medium" style={{ color: 'var(--kb-ink-3)' }}>
                      {inn.overs} ov · RR {inn.runRate.toFixed(2)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Concise Match Summary Preview */}
          {mergedSummaries.length > 0 && (
            <div
              className="mt-4 border-l-2 py-0.5 pl-3.5 text-xs leading-relaxed"
              style={{ borderColor: 'var(--kb-gold-solid)', color: 'var(--kb-ink-2)' }}
            >
              <p className="mb-1 inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.12em]" style={{ color: 'var(--kb-gold)' }}>
                <Award className="h-3.5 w-3.5" strokeWidth={1.65} />
                Match Summary
              </p>
              <p>
                {mergedSummaries[mergedSummaries.length - 1]?.highlights?.[0] || parsed.officialText}
              </p>
            </div>
          )}

          {/* Action Buttons to Explore Complete Match Data */}
          <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
            <button
              type="button"
              onClick={() => {
                onClose();
                onViewScorecard?.();
              }}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-md px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white transition-opacity hover:opacity-90"
              style={{ backgroundColor: 'var(--kb-brand)' }}
            >
              <FileText className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>View Full Scorecard</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onViewCommentary?.();
              }}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-md border px-4 py-2.5 text-xs font-bold uppercase tracking-wider transition-colors"
              style={{
                borderColor: 'var(--kb-rule-strong)',
                color: 'var(--kb-ink)',
                backgroundColor: 'transparent'
              }}
            >
              <span>Full Commentary</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function MatchResultStrip({ scoreboard, onReopenVictory }) {
  const parsed = useMemo(() => parseOfficialResult(scoreboard?.result), [scoreboard?.result]);

  if (!scoreboard || scoreboard.status !== 'completed') return null;

  return (
    <div
      className="border-b"
      style={{
        backgroundColor: parsed.kind === 'victory' ? 'var(--kb-brand-soft)' : 'var(--kb-tint-soft)',
        borderColor: parsed.kind === 'victory' ? 'var(--kb-brand-line)' : 'var(--kb-rule)'
      }}
    >
      <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs sm:px-6 lg:px-8">
        <div className="flex items-center gap-2">
          <Trophy
            className="h-4 w-4 shrink-0"
            strokeWidth={1.75}
            style={{ color: parsed.kind === 'victory' ? 'var(--kb-brand-ink)' : 'var(--kb-gold)' }}
          />
          <span className="font-bold uppercase tracking-wider" style={{ color: 'var(--kb-ink)' }}>
            Match Completed
          </span>
          <span style={{ color: 'var(--kb-ink-3)' }}>·</span>
          <span className="font-semibold" style={{ color: parsed.kind === 'victory' ? 'var(--kb-brand-ink)' : 'var(--kb-ink-2)' }}>
            {parsed.officialText}
          </span>
        </div>

        <button
          type="button"
          onClick={onReopenVictory}
          className="text-[11px] font-bold uppercase tracking-wider underline underline-offset-4 transition-opacity hover:opacity-80"
          style={{ color: 'var(--kb-brand-ink)' }}
        >
          View Result Card
        </button>
      </div>
    </div>
  );
}
