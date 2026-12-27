import { Ball, Match } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { computeScoreboard } from './scoreboardEngine.js';
import {
  callGroqChat,
  isGroqConfigured,
  safeParseJsonObject
} from './groqService.js';
import { broadcastMatchEvent } from './wsHub.js';
import { attachSummaryToHistory } from './matchHistoryService.js';

// ---------------------------------------------------------------------------
// 1. Ball-by-Ball Commentary (M6a — non-blocking, strictly grounded, fallback)
// ---------------------------------------------------------------------------

export function buildFallbackCommentary(ball) {
  const overTag = `${ball.overDisplay}`;
  if (ball.isWicket) {
    const how = ball.wicketType || 'out';
    const player = ball.dismissedPlayer || ball.striker;
    return `${overTag} WICKET! ${player} departs (${how}) — big breakthrough for ${ball.bowler}!`;
  }
  if (ball.isSix) {
    return `${overTag} MASSIVE SIX! ${ball.striker} sends ${ball.bowler} soaring into the stands!`;
  }
  if (ball.isFour) {
    return `${overTag} FOUR! Cracking stroke by ${ball.striker} off ${ball.bowler}.`;
  }
  if (ball.extraType === 'wide') {
    return `${overTag} Wide from ${ball.bowler} — bonus run gifted to ${ball.battingTeam}.`;
  }
  if (ball.extraType === 'noball') {
    return `${overTag} No-ball by ${ball.bowler}! ${ball.totalRuns} run${ball.totalRuns === 1 ? '' : 's'} added.`;
  }
  if (ball.extraType === 'bye' || ball.extraType === 'legbye') {
    const label = ball.extraType === 'bye' ? 'bye' : 'leg-bye';
    return `${overTag} Clever running for ${ball.totalRuns} ${label}.`;
  }
  if (ball.totalRuns === 0) {
    return `${overTag} Tight dot ball from ${ball.bowler}, keeping ${ball.striker} quiet.`;
  }
  if (ball.totalRuns === 1) {
    return `${overTag} ${ball.striker} taps ${ball.bowler} for a quick single.`;
  }
  return `${overTag} ${ball.striker} pushes ${ball.bowler} for ${ball.totalRuns} well-run runs.`;
}

export async function generateBallCommentary(ball) {
  const fallback = buildFallbackCommentary(ball);

  if (!isGroqConfigured()) {
    return { commentary: fallback, source: 'fallback' };
  }

  const factPayload = {
    overDisplay: ball.overDisplay,
    battingTeam: ball.battingTeam,
    bowlingTeam: ball.bowlingTeam,
    striker: ball.striker,
    bowler: ball.bowler,
    runsBat: ball.runsBat,
    runsExtras: ball.runsExtras,
    totalRuns: ball.totalRuns,
    extraType: ball.extraType,
    isWicket: ball.isWicket,
    wicketType: ball.wicketType,
    dismissedPlayer: ball.dismissedPlayer,
    isFour: ball.isFour,
    isSix: ball.isSix
  };

  const result = await callGroqChat({
    messages: [
      {
        role: 'system',
        content:
          'You are an energetic live cricket commentator. Write EXACTLY one short, punchy commentary line (max 22 words) describing ONLY the ball event JSON provided. Never invent shot angles, player career stats, crowd size, or numbers not present in the JSON. No quotes or prefixes.'
      },
      {
        role: 'user',
        content: JSON.stringify(factPayload)
      }
    ],
    temperature: 0.5,
    maxTokens: 60,
    timeoutMs: 4_500,
    retries: 1
  });

  if (!result.ok || !result.content) {
    return { commentary: fallback, source: 'fallback' };
  }

  const cleaned = result.content.replace(/^["']|["']$/g, '').replace(/\s+/g, ' ').trim();
  if (!cleaned || cleaned.length > 220) {
    return { commentary: fallback, source: 'fallback' };
  }

  return { commentary: cleaned, source: 'ai' };
}

export async function handleBallCommentaryHook(ball) {
  try {
    const { commentary, source } = await generateBallCommentary(ball);

    await Ball.updateOne(
      { matchId: ball.matchId, seq: ball.seq },
      {
        $set: {
          commentary,
          commentaryStatus: source
        }
      }
    );

    await broadcastMatchEvent(ball.matchId, {
      type: 'commentary_update',
      matchId: ball.matchId,
      seq: ball.seq,
      commentary,
      source,
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    console.warn(`[ai] Commentary hook failed for seq=${ball?.seq}:`, err.message);
  }
}

// ---------------------------------------------------------------------------
// 2. Grounded "Ask the Match" (M6b — verified MongoDB context only)
// ---------------------------------------------------------------------------

export function buildMatchContext(match, cycleBalls = []) {
  const scoreboard = computeScoreboard(match, cycleBalls);

  const recentDeliveries = [...cycleBalls]
    .sort((a, b) => a.seq - b.seq)
    .slice(-10)
    .map((b) => ({
      seq: b.seq,
      innings: b.innings,
      overDisplay: b.overDisplay,
      striker: b.striker,
      bowler: b.bowler,
      totalRuns: b.totalRuns,
      runsBat: b.runsBat,
      extraType: b.extraType,
      isWicket: b.isWicket,
      dismissedPlayer: b.dismissedPlayer,
      commentary: b.commentary
    }));

  return {
    matchId: scoreboard.matchId,
    title: scoreboard.title,
    status: scoreboard.status,
    currentInnings: scoreboard.currentInnings,
    oversPerInnings: scoreboard.oversPerInnings,
    battingTeam: scoreboard.battingTeam,
    bowlingTeam: scoreboard.bowlingTeam,
    score: `${scoreboard.runs}/${scoreboard.wickets}`,
    runs: scoreboard.runs,
    wickets: scoreboard.wickets,
    overs: scoreboard.overs,
    runRate: scoreboard.runRate,
    extras: scoreboard.extras,
    target: scoreboard.target,
    runsNeeded: scoreboard.runsNeeded,
    ballsRemaining: scoreboard.ballsRemaining,
    requiredRunRate: scoreboard.requiredRunRate,
    result: scoreboard.result,
    topScorer: scoreboard.topBatter,
    bestBowler: scoreboard.bestBowler,
    lastSixBalls: scoreboard.lastSixBalls,
    lastSeq: scoreboard.lastSeq,
    inningsBreakdown: scoreboard.innings.map((inn) => ({
      innings: inn.innings,
      battingTeam: inn.battingTeam,
      bowlingTeam: inn.bowlingTeam,
      score: `${inn.runs}/${inn.wickets}`,
      overs: inn.overs,
      runRate: inn.runRate,
      extras: inn.extras,
      topBatters: [...inn.batters]
        .sort((a, b) => b.runs - a.runs || a.balls - b.balls)
        .slice(0, 6),
      topBowlers: [...inn.bowlers]
        .sort((a, b) => b.wickets - a.wickets || a.runs - b.runs)
        .slice(0, 5),
      runsPerOver: inn.runsPerOver,
      fallOfWickets: inn.fallOfWickets
    })),
    recentDeliveries,
    inningsSummaries: scoreboard.inningsSummaries
  };
}

export function answerFromContextFallback(question, context) {
  const q = String(question || '').toLowerCase();

  // Explicitly refuse clearly out-of-scope questions (never hallucinate)
  const outOfScopeKeywords = [
    'weather',
    'rain tomorrow',
    'career',
    'world cup',
    'ipl',
    'birthday',
    'net worth',
    'salary',
    'stadium capacity',
    'ticket',
    'president',
    'next match',
    'ranking',
    'average in test',
    'who will win'
  ];
  if (outOfScopeKeywords.some((kw) => q.includes(kw))) {
    return "I can only answer questions using the persisted live match data (scores, overs, batters, bowlers, wickets, and balls) for this match, so I can't answer that.";
  }

  if (context.lastSeq === 0 || (context.recentDeliveries.length === 0 && context.runs === 0)) {
    return 'No balls have been bowled yet in the current match cycle. Check back once live play starts!';
  }

  if (q.includes('top') && (q.includes('scorer') || q.includes('batter') || q.includes('batsman') || q.includes('runs'))) {
    if (!context.topScorer) {
      return 'No batting stats are recorded yet.';
    }
    const tb = context.topScorer;
    return `${tb.name} is the current top scorer for ${context.battingTeam} with ${tb.runs} runs off ${tb.balls} balls (${tb.fours} fours, ${tb.sixes} sixes, SR ${tb.strikeRate}).`;
  }

  if (q.includes('best') && q.includes('bowl') || q.includes('most wickets') || q.includes('top bowler')) {
    if (!context.bestBowler) {
      return 'No bowling stats are recorded yet.';
    }
    const bb = context.bestBowler;
    return `${bb.name} leads the bowling attack with ${bb.wickets} wicket${bb.wickets === 1 ? '' : 's'} for ${bb.runs} runs in ${bb.overs} overs (economy ${bb.economy}).`;
  }

  if (q.includes('fall of wicket') || q.includes('wickets fell') || q.includes('who got out') || q.includes('dismiss')) {
    const activeInn = context.inningsBreakdown[context.inningsBreakdown.length - 1];
    if (!activeInn || activeInn.fallOfWickets.length === 0) {
      return `No wickets have fallen yet in ${context.battingTeam}'s innings (${context.score} in ${context.overs} overs).`;
    }
    const list = activeInn.fallOfWickets
      .map((f) => `${f.player} (${f.score} at ${f.overs})`)
      .join(', ');
    return `Fall of wickets for ${context.battingTeam}: ${list}.`;
  }

  if (q.includes('last ball') || q.includes('previous ball') || q.includes('latest ball')) {
    const last = context.recentDeliveries[context.recentDeliveries.length - 1];
    return `Latest ball (${last.overDisplay}): ${last.commentary || `${last.striker} scored ${last.totalRuns} off ${last.bowler}.`}`;
  }

  if (q.includes('last 6') || q.includes('last six') || q.includes('recent balls')) {
    const tokens = context.lastSixBalls.map((b) => b.token).join(', ');
    return `Last 6 deliveries (${context.overs} overs): ${tokens}.`;
  }

  if (q.includes('target') || q.includes('need') || q.includes('required') || q.includes('chase')) {
    if (context.target === null) {
      return `${context.battingTeam} are batting first (${context.score} in ${context.overs} overs), so no target is set yet.`;
    }
    if (context.status === 'completed' && context.result) {
      return `${context.result}. Target was ${context.target}.`;
    }
    return `${context.battingTeam} need ${context.runsNeeded} run${context.runsNeeded === 1 ? '' : 's'} from ${context.ballsRemaining} ball${context.ballsRemaining === 1 ? '' : 's'} to reach ${context.target} (RRR ${context.requiredRunRate}).`;
  }

  if (q.includes('run rate') || q.includes('crr') || q.includes('rate')) {
    return `${context.battingTeam}'s current run rate is ${context.runRate} (${context.score} in ${context.overs} overs).`;
  }

  if (q.includes('extra') || q.includes('wide') || q.includes('no ball') || q.includes('noball')) {
    const e = context.extras;
    return `Extras so far: ${e.total} (wides: ${e.wides}, no-balls: ${e.noBalls}, byes: ${e.byes}, leg-byes: ${e.legByes}).`;
  }

  if (q.includes('over') && q.includes('run')) {
    const activeInn = context.inningsBreakdown[context.inningsBreakdown.length - 1];
    if (!activeInn?.runsPerOver?.length) {
      return 'No over breakdown is available yet.';
    }
    const breakdown = activeInn.runsPerOver
      .map((o) => `Over ${o.over}: ${o.runs} run${o.runs === 1 ? '' : 's'}${o.wickets ? ` (${o.wickets}W)` : ''}`)
      .join(', ');
    return `Runs per over (${context.battingTeam}): ${breakdown}.`;
  }

  if (q.includes('score') || q.includes('status') || q.includes('who is winning') || q.includes('summary') || q.includes('update')) {
    const tail = context.result
      ? ` Result: ${context.result}.`
      : context.target !== null && context.runsNeeded !== null
        ? ` Need ${context.runsNeeded} off ${context.ballsRemaining} balls (target ${context.target}).`
        : '';
    return `${context.battingTeam} are ${context.score} in ${context.overs} overs (RR ${context.runRate}).${tail}`;
  }

  // Default honest refusal rather than inventing an answer
  return `I can only answer using recorded stats from this match. Right now ${context.battingTeam} are ${context.score} in ${context.overs} overs (RR ${context.runRate}) — try asking about score, run rate, top scorer, best bowler, wickets, extras, runs per over, last 6 balls, or target.`;
}

export async function askTheMatch({ matchId, question }) {
  const match = await Match.findOne({ matchId }).lean();
  if (!match) {
    throw new AppError(`Match not found: ${matchId}`, 404, 'MATCH_NOT_FOUND');
  }

  const cycleBalls = await Ball.find({
    matchId,
    cycle: match.cycle ?? 1
  })
    .sort({ seq: 1 })
    .lean();

  const context = buildMatchContext(match, cycleBalls);

  const meta = {
    matchId,
    lastSeq: context.lastSeq,
    score: context.score,
    overs: context.overs,
    battingTeam: context.battingTeam
  };

  if (!isGroqConfigured()) {
    return {
      answer: answerFromContextFallback(question, context),
      source: 'fallback',
      meta
    };
  }

  const result = await callGroqChat({
    messages: [
      {
        role: 'system',
        content: [
          'You are "Ask the Match", a strictly grounded cricket match assistant.',
          'Answer the fan\'s question using ONLY the verified MATCH_DATA JSON provided below.',
          'RULES:',
          '1. NEVER invent, estimate, or extrapolate ANY number, player stat, career record, or event not explicitly present in MATCH_DATA.',
          '2. If the question cannot be answered directly from MATCH_DATA (e.g. weather, career stats, future predictions, unrelated topics), politely refuse in one sentence and state what match data you have.',
          '3. Keep answers concise (1–3 sentences), accurate, and cite exact numbers from MATCH_DATA.'
        ].join('\n')
      },
      {
        role: 'user',
        content: `MATCH_DATA:\n${JSON.stringify(context)}\n\nQUESTION: ${question}`
      }
    ],
    temperature: 0.1,
    maxTokens: 180,
    timeoutMs: 6_000,
    retries: 1
  });

  if (!result.ok || !result.content) {
    return {
      answer: answerFromContextFallback(question, context),
      source: 'fallback',
      meta
    };
  }

  return {
    answer: result.content,
    source: 'ai',
    meta
  };
}

// ---------------------------------------------------------------------------
// 3. AI Chat Moderation (wired into moderationService.js)
// ---------------------------------------------------------------------------

export async function moderateWithGroq(text) {
  if (!isGroqConfigured()) {
    return null; // Let moderationService rely cleanly on rule-based filter
  }

  const result = await callGroqChat({
    messages: [
      {
        role: 'system',
        content:
          'You are a live sports chat moderator. Classify whether the message is safe for a cricket fan chat. ALLOW normal passionate cricket banter ("terrible shot", "bumrah crushed him", "come on india!"). BLOCK hate speech, slurs, harassment, threats, sexual abuse, or spam/scams. Reply ONLY with strict JSON: {"allowed": true|false, "reason": "short reason or empty string"}.'
      },
      {
        role: 'user',
        content: String(text || '').slice(0, 500)
      }
    ],
    temperature: 0,
    maxTokens: 60,
    timeoutMs: 3_500,
    retries: 0,
    jsonMode: true
  });

  if (!result.ok || !result.content) {
    return null;
  }

  const parsed = safeParseJsonObject(result.content);
  if (!parsed || typeof parsed.allowed !== 'boolean') {
    return null;
  }

  return {
    allowed: parsed.allowed,
    reason: parsed.allowed ? '' : String(parsed.reason || 'Message flagged as inappropriate')
  };
}

// ---------------------------------------------------------------------------
// 4. AI Innings Summary (G2 — exactly 3 highlights, grounded + fallback)
// ---------------------------------------------------------------------------

export function buildFallbackInningsHighlights(inningsStats) {
  const battingTeam = inningsStats.battingTeam || 'Batting side';
  const bowlingTeam = inningsStats.bowlingTeam || 'Bowling side';

  const topBatter = [...(inningsStats.batters || [])].sort(
    (a, b) => b.runs - a.runs || a.balls - b.balls
  )[0];
  const bestBowler = [...(inningsStats.bowlers || [])].sort(
    (a, b) => b.wickets - a.wickets || a.runs - b.runs
  )[0];
  const bigOver = [...(inningsStats.runsPerOver || [])].sort(
    (a, b) => b.runs - a.runs
  )[0];

  const h1 = `${battingTeam} posted ${inningsStats.runs}/${inningsStats.wickets} in ${inningsStats.overs} overs (RR ${inningsStats.runRate}).`;

  const h2 = topBatter
    ? `${topBatter.name} top-scored with ${topBatter.runs} off ${topBatter.balls} balls (${topBatter.fours} fours, ${topBatter.sixes} sixes).`
    : `Extras contributed ${inningsStats.extras?.total ?? 0} runs to the innings total.`;

  const h3 = bestBowler && bestBowler.wickets > 0
    ? `${bestBowler.name} led ${bowlingTeam} with ${bestBowler.wickets}/${bestBowler.runs} in ${bestBowler.overs} overs.`
    : bigOver
      ? `The most productive over was Over ${bigOver.over}, yielding ${bigOver.runs} runs.`
      : `${bowlingTeam} bowled tightly, conceding ${inningsStats.runs} runs across ${inningsStats.overs} overs.`;

  return [h1, h2, h3];
}

function normalizeThreeHighlights(candidate, fallback) {
  if (!Array.isArray(candidate)) return fallback;
  const cleaned = candidate
    .map((item) => String(item || '').trim())
    .filter(Boolean)
    .slice(0, 3);

  while (cleaned.length < 3) {
    cleaned.push(fallback[cleaned.length]);
  }
  return cleaned;
}

export async function generateInningsSummary({ matchId, cycle, innings, inningsStats }) {
  if (!inningsStats) return null;

  const fallbackHighlights = buildFallbackInningsHighlights(inningsStats);
  let highlights = fallbackHighlights;
  let source = 'fallback';

  if (isGroqConfigured()) {
    const facts = {
      innings,
      battingTeam: inningsStats.battingTeam,
      bowlingTeam: inningsStats.bowlingTeam,
      runs: inningsStats.runs,
      wickets: inningsStats.wickets,
      overs: inningsStats.overs,
      runRate: inningsStats.runRate,
      extras: inningsStats.extras,
      topBatters: [...(inningsStats.batters || [])]
        .sort((a, b) => b.runs - a.runs || a.balls - b.balls)
        .slice(0, 4),
      topBowlers: [...(inningsStats.bowlers || [])]
        .sort((a, b) => b.wickets - a.wickets || a.runs - b.runs)
        .slice(0, 4),
      runsPerOver: inningsStats.runsPerOver || [],
      fallOfWickets: inningsStats.fallOfWickets || []
    };

    const result = await callGroqChat({
      messages: [
        {
          role: 'system',
          content:
            'You are a cricket analyst summarizing a completed innings. Using ONLY the JSON stats provided, return strict JSON {"highlights": ["...", "...", "..."]} containing EXACTLY 3 crisp single-sentence highlights. Never invent any numbers or facts not in the JSON.'
        },
        {
          role: 'user',
          content: JSON.stringify(facts)
        }
      ],
      temperature: 0.3,
      maxTokens: 200,
      timeoutMs: 6_000,
      retries: 1,
      jsonMode: true
    });

    if (result.ok && result.content) {
      const parsed = safeParseJsonObject(result.content);
      if (parsed && Array.isArray(parsed.highlights) && parsed.highlights.length >= 1) {
        highlights = normalizeThreeHighlights(parsed.highlights, fallbackHighlights);
        source = 'ai';
      }
    }
  }

  const summary = {
    innings,
    battingTeam: inningsStats.battingTeam,
    runs: inningsStats.runs,
    wickets: inningsStats.wickets,
    overs: inningsStats.overs,
    highlights,
    source,
    generatedAt: new Date()
  };

  // Replace existing summary for the same innings in current cycle
  await Match.updateOne(
    { matchId },
    { $pull: { inningsSummaries: { innings } } }
  );
  await Match.updateOne(
    { matchId },
    { $push: { inningsSummaries: summary } }
  );

  // Also persist onto archived MatchHistory record if this cycle already completed
  if (cycle) {
    attachSummaryToHistory(matchId, cycle, summary).catch(() => {});
  }

  await broadcastMatchEvent(matchId, {
    type: 'innings_summary',
    matchId,
    innings,
    summary: {
      ...summary,
      generatedAt: summary.generatedAt.toISOString()
    }
  });

  return summary;
}

export async function getMatchSummaries(matchId) {
  const match = await Match.findOne({ matchId }).lean();
  if (!match) {
    throw new AppError(`Match not found: ${matchId}`, 404, 'MATCH_NOT_FOUND');
  }

  const summaries = (match.inningsSummaries || [])
    .slice()
    .sort((a, b) => a.innings - b.innings)
    .map((s) => ({
      innings: s.innings,
      battingTeam: s.battingTeam,
      runs: s.runs,
      wickets: s.wickets,
      overs: s.overs,
      highlights: s.highlights,
      source: s.source || 'fallback',
      generatedAt: s.generatedAt ? new Date(s.generatedAt).toISOString() : null
    }));

  return {
    matchId,
    cycle: match.cycle ?? 1,
    status: match.status,
    summaries
  };
}
