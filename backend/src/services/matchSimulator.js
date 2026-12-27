import { Match, Ball, Prediction } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import {
  computeScoreboard,
  formatOvers,
  serializeBall
} from './scoreboardEngine.js';
import { broadcastMatchEvent } from './wsHub.js';
import { archiveCompletedMatch } from './matchHistoryService.js';

const DEFAULT_INTERVAL_MS = 2800; // Strictly <= 3s for M2 requirement
const POST_MATCH_HOLD_MS = 18_000; // Hold completed result screen ~18s before auto-looping

// Active loop timers per matchId
const timers = new Map();
// Single-writer promise chain lock per matchId to prevent seq / state races
const writeLocks = new Map();
// In-memory state cache for brief transition pauses (innings break / match complete)
const pendingTransitions = new Map();
// Timestamp until which automatic timer ticks hold on the completed result screen
const completedHoldUntil = new Map();

// Hooks populated by Step 3 (predictions scoring) & Step 4 (AI commentary / innings summary)
const hooks = {
  onBall: null,
  onOverComplete: null,
  onInningsComplete: null
};

export function registerSimulatorHooks(newHooks = {}) {
  if (typeof newHooks.onBall === 'function') hooks.onBall = newHooks.onBall;
  if (typeof newHooks.onOverComplete === 'function') {
    hooks.onOverComplete = newHooks.onOverComplete;
  }
  if (typeof newHooks.onInningsComplete === 'function') {
    hooks.onInningsComplete = newHooks.onInningsComplete;
  }
}

function withMatchLock(matchId, task) {
  const previous = writeLocks.get(matchId) || Promise.resolve();
  const next = previous.catch(() => {}).then(task);
  writeLocks.set(matchId, next);
  next.finally(() => {
    if (writeLocks.get(matchId) === next) {
      writeLocks.delete(matchId);
    }
  });
  return next;
}

function getBowlerPool(players = []) {
  // Prefer realistic lower-order bowlers + all-rounders if full squad exists
  if (players.length >= 11) {
    return [players[8], players[9], players[10], players[7], players[4], players[6]];
  }
  if (players.length >= 4) {
    return players.slice(-4);
  }
  return players.length ? players : ['Bowler 1', 'Bowler 2'];
}

function pickNextBowler(bowlerPool, currentBowler, overIndex) {
  if (bowlerPool.length === 0) return 'Bowler 1';
  if (bowlerPool.length === 1) return bowlerPool[0];

  const candidate = bowlerPool[overIndex % bowlerPool.length];
  if (candidate !== currentBowler) return candidate;
  return bowlerPool[(overIndex + 1) % bowlerPool.length];
}

function deriveLineupState(match, inningsNumber, inningsBalls) {
  const battingTeam = inningsNumber === 1 ? match.teams.home : match.teams.away;
  const bowlingTeam = inningsNumber === 1 ? match.teams.away : match.teams.home;

  const batters = battingTeam.players?.length
    ? battingTeam.players
    : ['Batter 1', 'Batter 2', 'Batter 3', 'Batter 4', 'Batter 5', 'Batter 6'];
  const bowlerPool = getBowlerPool(bowlingTeam.players);

  let striker = batters[0] || 'Batter 1';
  let nonStriker = batters[1] || 'Batter 2';
  let nextBatterIndex = 2;
  let legalBalls = 0;
  let runs = 0;
  let wickets = 0;
  let bowler = bowlerPool[0];
  let lastBowler = null;

  for (const ball of inningsBalls) {
    striker = ball.striker;
    nonStriker = ball.nonStriker;
    bowler = ball.bowler;
    runs += ball.totalRuns ?? 0;

    if (ball.isLegal) {
      legalBalls += 1;
    }

    if (ball.isWicket) {
      wickets += 1;
      const dismissed = ball.dismissedPlayer || striker;
      const incoming = batters[nextBatterIndex] || `Batter ${nextBatterIndex + 1}`;
      nextBatterIndex += 1;

      if (dismissed === striker) {
        striker = incoming;
      } else {
        nonStriker = incoming;
      }
    }

    // Strike rotation on odd runs (runsBat for normal/noball, totalRuns for bye/legbye)
    if (ball.extraType === 'bye' || ball.extraType === 'legbye') {
      if ((ball.totalRuns ?? 0) % 2 === 1) {
        [striker, nonStriker] = [nonStriker, striker];
      }
    } else if (ball.extraType === 'wide') {
      // Extra wide runs beyond 1 mean batters ran
      if (((ball.totalRuns ?? 1) - 1) % 2 === 1) {
        [striker, nonStriker] = [nonStriker, striker];
      }
    } else if ((ball.runsBat ?? 0) % 2 === 1) {
      [striker, nonStriker] = [nonStriker, striker];
    }

    // End of over rotation
    if (ball.isLegal && legalBalls % 6 === 0) {
      [striker, nonStriker] = [nonStriker, striker];
      lastBowler = bowler;
      const completedOvers = Math.floor(legalBalls / 6);
      bowler = pickNextBowler(bowlerPool, lastBowler, completedOvers);
    }
  }

  return {
    battingTeamName: battingTeam.name,
    bowlingTeamName: bowlingTeam.name,
    striker,
    nonStriker,
    bowler,
    legalBalls,
    runs,
    wickets
  };
}

// Weighted T20-style outcome generator for lively, realistic demo feeds
function generateDeliveryOutcome() {
  const r = Math.random();

  if (r < 0.25) {
    return { isLegal: true, runsBat: 0, runsExtras: 0, extraType: null, isWicket: false };
  }
  if (r < 0.56) {
    return { isLegal: true, runsBat: 1, runsExtras: 0, extraType: null, isWicket: false };
  }
  if (r < 0.68) {
    return { isLegal: true, runsBat: 2, runsExtras: 0, extraType: null, isWicket: false };
  }
  if (r < 0.71) {
    return { isLegal: true, runsBat: 3, runsExtras: 0, extraType: null, isWicket: false };
  }
  if (r < 0.82) {
    return { isLegal: true, runsBat: 4, runsExtras: 0, extraType: null, isWicket: false };
  }
  if (r < 0.88) {
    return { isLegal: true, runsBat: 6, runsExtras: 0, extraType: null, isWicket: false };
  }
  if (r < 0.91) {
    // Wide
    return { isLegal: false, runsBat: 0, runsExtras: 1, extraType: 'wide', isWicket: false };
  }
  if (r < 0.93) {
    // No-ball (1 extra + occasional bat run)
    const runsBat = Math.random() < 0.4 ? 1 : 0;
    return { isLegal: false, runsBat, runsExtras: 1, extraType: 'noball', isWicket: false };
  }
  if (r < 0.945) {
    // Leg-bye / Bye
    const extraType = Math.random() < 0.5 ? 'legbye' : 'bye';
    return { isLegal: true, runsBat: 0, runsExtras: 1, extraType, isWicket: false };
  }

  // Wicket (~5.5% probability)
  const wicketTypes = ['bowled', 'caught', 'caught', 'lbw', 'runout', 'stumped'];
  const wicketType = wicketTypes[Math.floor(Math.random() * wicketTypes.length)];
  return {
    isLegal: true,
    runsBat: 0,
    runsExtras: 0,
    extraType: null,
    isWicket: true,
    wicketType
  };
}

function buildQuickFallbackLine(ball) {
  if (ball.isWicket) {
    return `WICKET! ${ball.dismissedPlayer} is out (${ball.wicketType}) off ${ball.bowler}.`;
  }
  if (ball.isSix) {
    return `SIX! ${ball.striker} launches ${ball.bowler} over the ropes!`;
  }
  if (ball.isFour) {
    return `FOUR! Crisp boundary by ${ball.striker} off ${ball.bowler}.`;
  }
  if (ball.extraType === 'wide') {
    return `Wide ball from ${ball.bowler}, extra run added.`;
  }
  if (ball.extraType === 'noball') {
    return `No-ball by ${ball.bowler}! Free extra run.`;
  }
  if (ball.extraType === 'bye' || ball.extraType === 'legbye') {
    return `${ball.totalRuns} ${ball.extraType === 'bye' ? 'bye' : 'leg-bye'} taken.`;
  }
  if (ball.totalRuns === 0) {
    return `Dot ball — tidy delivery from ${ball.bowler} to ${ball.striker}.`;
  }
  return `${ball.striker} takes ${ball.totalRuns} run${ball.totalRuns === 1 ? '' : 's'} off ${ball.bowler}.`;
}

async function safeBroadcastScoreboard(match, cycleBalls) {
  const scoreboard = computeScoreboard(match, cycleBalls);
  await broadcastMatchEvent(match.matchId, {
    type: 'scoreboard',
    matchId: match.matchId,
    scoreboard
  });
  return scoreboard;
}

async function emitNextBallUnlocked(matchId, { fromTimer = false } = {}) {
  let match = await Match.findOne({ matchId });
  if (!match) {
    throw new AppError(`Match not found: ${matchId}`, 404, 'MATCH_NOT_FOUND');
  }

  // Respect 18-second post-match hold on automatic timer ticks so the Victory screen stays visible
  if (fromTimer && match.status === 'completed') {
    const holdUntil = completedHoldUntil.get(matchId) || 0;
    if (Date.now() < holdUntil) {
      return null;
    }
  }

  // Handle seamless transition ticks after innings_break or completed
  const pending = pendingTransitions.get(matchId);
  if (match.status === 'innings_break') {
    pendingTransitions.delete(matchId);
    match = await Match.findOneAndUpdate(
      { matchId },
      {
        $set: {
          status: 'live',
          currentInnings: 2,
          battingTeamIndex: 1
        }
      },
      { returnDocument: 'after' }
    );
  } else if (match.status === 'completed' || pending === 'loop_reset') {
    pendingTransitions.delete(matchId);
    completedHoldUntil.delete(matchId);
    match = await Match.findOneAndUpdate(
      { matchId },
      {
        $set: {
          status: 'live',
          currentInnings: 1,
          battingTeamIndex: 0,
          inningsSummaries: [],
          startedAt: new Date(),
          endedAt: null
        },
        $inc: { cycle: 1 }
      },
      { returnDocument: 'after' }
    );
  }

  const cycle = match.cycle ?? 1;
  const innings = match.currentInnings ?? 1;
  const oversPerInnings = match.oversPerInnings ?? 5;
  const maxLegalBalls = oversPerInnings * 6;

  const cycleBalls = await Ball.find({ matchId, cycle }).sort({ seq: 1 }).lean();
  const innings1Balls = cycleBalls.filter((b) => b.innings === 1);
  const inningsBalls = cycleBalls.filter((b) => b.innings === innings);

  const innings1Runs = innings1Balls.reduce((sum, b) => sum + (b.totalRuns ?? 0), 0);
  const target = innings === 2 ? innings1Runs + 1 : null;

  const state = deriveLineupState(match, innings, inningsBalls);
  const outcome = generateDeliveryOutcome();

  const newLegalBalls = state.legalBalls + (outcome.isLegal ? 1 : 0);
  const over = Math.floor(state.legalBalls / 6) + 1; // 1-indexed over
  const ballInOver = outcome.isLegal
    ? (state.legalBalls % 6) + 1
    : state.legalBalls % 6;
  const overDisplay = formatOvers(newLegalBalls);

  const totalRuns = outcome.runsBat + outcome.runsExtras;
  const dismissedPlayer = outcome.isWicket
    ? outcome.wicketType === 'runout' && Math.random() < 0.35
      ? state.nonStriker
      : state.striker
    : null;

  // Atomic monotonic seq assignment (never collides with unique { matchId, seq })
  const updatedMatchForSeq = await Match.findOneAndUpdate(
    { matchId },
    { $inc: { lastSeq: 1 } },
    { returnDocument: 'after' }
  );
  const seq = updatedMatchForSeq.lastSeq;

  const ballDraft = {
    matchId,
    seq,
    cycle,
    innings,
    over,
    ballInOver,
    overDisplay,
    isLegal: outcome.isLegal,
    battingTeam: state.battingTeamName,
    bowlingTeam: state.bowlingTeamName,
    striker: state.striker,
    nonStriker: state.nonStriker,
    bowler: state.bowler,
    runsBat: outcome.runsBat,
    runsExtras: outcome.runsExtras,
    totalRuns,
    extraType: outcome.extraType,
    isWicket: outcome.isWicket,
    wicketType: outcome.wicketType ?? null,
    dismissedPlayer,
    isFour: outcome.runsBat === 4,
    isSix: outcome.runsBat === 6,
    commentary: '',
    commentaryStatus: 'pending',
    timestamp: new Date()
  };

  // Seed deterministic placeholder immediately; AI commentary hook (Step 4) updates asynchronously
  ballDraft.commentary = buildQuickFallbackLine(ballDraft);

  const savedBall = await Ball.create(ballDraft);
  const serializedBall = serializeBall(savedBall);
  const updatedCycleBalls = [...cycleBalls, serializedBall];

  const newTotalRuns = state.runs + totalRuns;
  const newWickets = state.wickets + (outcome.isWicket ? 1 : 0);

  const overCompleted = outcome.isLegal && newLegalBalls % 6 === 0;
  const inningsEnded =
    newLegalBalls >= maxLegalBalls ||
    newWickets >= 10 ||
    (innings === 2 && target !== null && newTotalRuns >= target);

  let latestMatch = updatedMatchForSeq;

  if (inningsEnded && innings === 1) {
    latestMatch = await Match.findOneAndUpdate(
      { matchId },
      { $set: { status: 'innings_break', currentInnings: 1, battingTeamIndex: 0 } },
      { returnDocument: 'after' }
    );
    pendingTransitions.set(matchId, 'innings_2');
  } else if (inningsEnded && innings === 2) {
    latestMatch = await Match.findOneAndUpdate(
      { matchId },
      { $set: { status: 'completed', endedAt: new Date() } },
      { returnDocument: 'after' }
    );
    pendingTransitions.set(matchId, 'loop_reset');
    completedHoldUntil.set(matchId, Date.now() + POST_MATCH_HOLD_MS);
  } else if (latestMatch.status !== 'live') {
    latestMatch = await Match.findOneAndUpdate(
      { matchId },
      { $set: { status: 'live' } },
      { returnDocument: 'after' }
    );
  }

  // 1) IMMEDIATELY broadcast ball event first (strictly non-blocking for AI)
  await broadcastMatchEvent(matchId, serializedBall);

  // 2) Broadcast wicket alert if a wicket fell
  if (serializedBall.isWicket) {
    await broadcastMatchEvent(matchId, {
      type: 'wicket_alert',
      matchId,
      seq: serializedBall.seq,
      innings,
      overDisplay,
      player: dismissedPlayer,
      bowler: state.bowler,
      wicketType: serializedBall.wicketType,
      score: `${newTotalRuns}/${newWickets}`,
      battingTeam: state.battingTeamName,
      timestamp: serializedBall.timestamp
    });
  }

  // 3) Broadcast exact computed scoreboard
  const scoreboard = await safeBroadcastScoreboard(latestMatch, updatedCycleBalls);

  // 3b) Archive completed match once into MatchHistory (idempotent, non-blocking)
  if (inningsEnded && innings === 2) {
    archiveCompletedMatch({
      match: latestMatch,
      scoreboard,
      ballCount: updatedCycleBalls.length
    }).catch((err) => {
      console.warn('[simulator] Failed to archive completed match:', err.message);
    });
  }

  // 4) Fire non-blocking lifecycle hooks (Steps 3 & 4)
  if (hooks.onBall) {
    Promise.resolve(hooks.onBall(serializedBall, latestMatch, scoreboard)).catch((err) => {
      console.warn('[simulator] onBall hook error:', err.message);
    });
  }

  if (overCompleted || inningsEnded) {
    const overBalls = updatedCycleBalls.filter(
      (b) => b.innings === innings && b.over === over
    );
    const overRuns = overBalls.reduce((sum, b) => sum + (b.totalRuns ?? 0), 0);

    if (hooks.onOverComplete) {
      Promise.resolve(
        hooks.onOverComplete({ matchId, cycle, innings, over, actualRuns: overRuns })
      ).catch((err) => {
        console.warn('[simulator] onOverComplete hook error:', err.message);
      });
    }
  }

  if (inningsEnded && hooks.onInningsComplete) {
    const finishedInningsStats = scoreboard.innings.find((inn) => inn.innings === innings);
    Promise.resolve(
      hooks.onInningsComplete({
        matchId,
        cycle,
        innings,
        match: latestMatch,
        inningsStats: finishedInningsStats,
        scoreboard
      })
    ).catch((err) => {
      console.warn('[simulator] onInningsComplete hook error:', err.message);
    });
  }

  return {
    ball: serializedBall,
    scoreboard,
    match: latestMatch.toPublicJSON()
  };
}

export function emitSingleBall(matchId, options = {}) {
  return withMatchLock(matchId, () => emitNextBallUnlocked(matchId, options));
}

export function startSimulatorLoop(matchId, intervalMs) {
  stopSimulatorLoop(matchId);

  const safeInterval = Math.min(
    30_000,
    Math.max(500, intervalMs || DEFAULT_INTERVAL_MS)
  );

  const timer = setInterval(() => {
    emitSingleBall(matchId, { fromTimer: true }).catch((err) => {
      console.error(`[simulator] Error emitting ball for "${matchId}":`, err.message);
    });
  }, safeInterval);

  if (typeof timer.unref === 'function') {
    timer.unref();
  }

  timers.set(matchId, { timer, intervalMs: safeInterval });
  console.log(`[simulator] Started loop for "${matchId}" (${safeInterval}ms interval)`);
}

export function stopSimulatorLoop(matchId) {
  const entry = timers.get(matchId);
  if (entry) {
    clearInterval(entry.timer);
    timers.delete(matchId);
    console.log(`[simulator] Stopped loop for "${matchId}"`);
  }
}

export async function startMatchSimulator(matchId, intervalMs) {
  const match = await Match.findOne({ matchId });
  if (!match) {
    throw new AppError(`Match not found: ${matchId}`, 404, 'MATCH_NOT_FOUND');
  }

  const nextInterval = intervalMs ?? match.simulationIntervalMs ?? DEFAULT_INTERVAL_MS;
  const updated = await Match.findOneAndUpdate(
    { matchId },
    {
      $set: {
        isSimulatorRunning: true,
        simulationIntervalMs: nextInterval,
        status: match.status === 'paused' ? 'live' : match.status
      }
    },
    { returnDocument: 'after' }
  );

  startSimulatorLoop(matchId, nextInterval);
  const cycleBalls = await Ball.find({ matchId, cycle: updated.cycle }).sort({ seq: 1 }).lean();
  const scoreboard = await safeBroadcastScoreboard(updated, cycleBalls);

  return { match: updated.toPublicJSON(), scoreboard };
}

export async function pauseMatchSimulator(matchId) {
  stopSimulatorLoop(matchId);

  const updated = await Match.findOneAndUpdate(
    { matchId },
    { $set: { isSimulatorRunning: false, status: 'paused' } },
    { returnDocument: 'after' }
  );

  if (!updated) {
    throw new AppError(`Match not found: ${matchId}`, 404, 'MATCH_NOT_FOUND');
  }

  const cycleBalls = await Ball.find({ matchId, cycle: updated.cycle }).sort({ seq: 1 }).lean();
  const scoreboard = await safeBroadcastScoreboard(updated, cycleBalls);

  return { match: updated.toPublicJSON(), scoreboard };
}

export async function resumeMatchSimulator(matchId, intervalMs) {
  return startMatchSimulator(matchId, intervalMs);
}

export function resetMatchSimulator(matchId, { hardReset = false } = {}) {
  return withMatchLock(matchId, async () => {
    const match = await Match.findOne({ matchId });
    if (!match) {
      throw new AppError(`Match not found: ${matchId}`, 404, 'MATCH_NOT_FOUND');
    }

    pendingTransitions.delete(matchId);
    completedHoldUntil.delete(matchId);

    let updated;
    if (hardReset) {
      await Promise.all([
        Ball.deleteMany({ matchId }),
        Prediction.deleteMany({ matchId })
      ]);
      updated = await Match.findOneAndUpdate(
        { matchId },
        {
          $set: {
            status: 'live',
            currentInnings: 1,
            battingTeamIndex: 0,
            lastSeq: 0,
            cycle: 1,
            inningsSummaries: [],
            startedAt: new Date(),
            endedAt: null
          }
        },
        { returnDocument: 'after' }
      );
    } else {
      // Safe soft reset: increments cycle while preserving strictly increasing seq
      updated = await Match.findOneAndUpdate(
        { matchId },
        {
          $set: {
            status: 'live',
            currentInnings: 1,
            battingTeamIndex: 0,
            inningsSummaries: [],
            startedAt: new Date(),
            endedAt: null
          },
          $inc: { cycle: 1 }
        },
        { returnDocument: 'after' }
      );
    }

    const scoreboard = await safeBroadcastScoreboard(updated, []);

    return { match: updated.toPublicJSON(), scoreboard, hardReset };
  });
}

export async function fastForwardInnings(matchId) {
  const match = await Match.findOne({ matchId });
  if (!match) {
    throw new AppError(`Match not found: ${matchId}`, 404, 'MATCH_NOT_FOUND');
  }

  const startInnings = match.currentInnings;
  const maxDeliveriesSafety = (match.oversPerInnings ?? 5) * 10 + 10;
  let lastResult = null;
  let emittedCount = 0;

  for (let i = 0; i < maxDeliveriesSafety; i += 1) {
    lastResult = await emitSingleBall(matchId);
    emittedCount += 1;

    if (
      lastResult.match.status === 'innings_break' ||
      lastResult.match.status === 'completed' ||
      lastResult.match.currentInnings !== startInnings
    ) {
      break;
    }
  }

  return {
    emittedCount,
    match: lastResult?.match ?? match.toPublicJSON(),
    scoreboard: lastResult?.scoreboard ?? null
  };
}

export async function startAllActiveSimulators() {
  const activeMatches = await Match.find({ isSimulatorRunning: true }).lean();
  for (const match of activeMatches) {
    startSimulatorLoop(match.matchId, match.simulationIntervalMs || DEFAULT_INTERVAL_MS);
  }
}

export function stopAllSimulators() {
  for (const matchId of Array.from(timers.keys())) {
    stopSimulatorLoop(matchId);
  }
}

export function isSimulatorActive(matchId) {
  return timers.has(matchId);
}
