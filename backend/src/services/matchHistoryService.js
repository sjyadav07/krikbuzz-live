import { Ball, Match, MatchHistory } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { serializeBall } from './scoreboardEngine.js';

export function parseOfficialOutcome(resultText) {
  const raw = String(resultText || '').trim();
  if (!raw) {
    return {
      outcomeType: 'no_result',
      winner: null,
      margin: null,
      result: 'No official result recorded'
    };
  }

  const wonMatch = raw.match(/^(.+?)\s+won\s+by\s+(.+)$/i);
  if (wonMatch) {
    return {
      outcomeType: 'victory',
      winner: wonMatch[1].trim(),
      margin: `Won by ${wonMatch[2].trim().replace(/\.$/, '')}`,
      result: raw
    };
  }

  if (/\btied?\b/i.test(raw)) {
    return { outcomeType: 'tie', winner: null, margin: null, result: raw };
  }

  if (/\bdraw(n)?\b/i.test(raw)) {
    return { outcomeType: 'draw', winner: null, margin: null, result: raw };
  }

  return { outcomeType: 'no_result', winner: null, margin: null, result: raw };
}

function serializeHistorySummary(doc) {
  const h = doc?.toObject ? doc.toObject() : doc;
  return {
    id: String(h._id ?? `${h.matchId}-${h.cycle}`),
    matchId: h.matchId,
    cycle: h.cycle,
    title: h.title,
    shortTitle: h.shortTitle,
    oversPerInnings: h.oversPerInnings,
    teams: h.teams,
    outcomeType: h.outcomeType,
    winner: h.winner ?? null,
    margin: h.margin ?? null,
    result: h.result,
    innings: (h.innings || []).map((inn) => ({
      innings: inn.innings,
      battingTeam: inn.battingTeam,
      battingTeamShort: inn.battingTeamShort,
      bowlingTeam: inn.bowlingTeam,
      bowlingTeamShort: inn.bowlingTeamShort,
      runs: inn.runs,
      wickets: inn.wickets,
      overs: inn.overs,
      runRate: inn.runRate
    })),
    ballCount: h.ballCount ?? 0,
    startedAt: h.startedAt ? new Date(h.startedAt).toISOString() : null,
    endedAt: h.endedAt ? new Date(h.endedAt).toISOString() : null
  };
}

/**
 * Idempotently archives a completed match cycle into MongoDB.
 * Uses $setOnInsert + unique { matchId, cycle } index so duplicates are impossible.
 */
export async function archiveCompletedMatch({ match, scoreboard, ballCount = 0 }) {
  if (!match || !scoreboard || scoreboard.status !== 'completed') {
    return null;
  }

  const matchId = match.matchId ?? scoreboard.matchId;
  const cycle = match.cycle ?? scoreboard.cycle ?? 1;
  const outcome = parseOfficialOutcome(scoreboard.result);

  const inningsSnapshot = (scoreboard.innings || []).map((inn) => ({
    innings: inn.innings,
    battingTeam: inn.battingTeam,
    battingTeamShort: inn.battingTeamShort || '',
    bowlingTeam: inn.bowlingTeam,
    bowlingTeamShort: inn.bowlingTeamShort || '',
    runs: inn.runs ?? 0,
    wickets: inn.wickets ?? 0,
    legalBalls: inn.legalBalls ?? 0,
    overs: inn.overs || '0.0',
    runRate: inn.runRate ?? 0,
    extras: inn.extras || { total: 0, wides: 0, noBalls: 0, byes: 0, legByes: 0 },
    batters: inn.batters || [],
    bowlers: inn.bowlers || [],
    runsPerOver: inn.runsPerOver || [],
    fallOfWickets: inn.fallOfWickets || []
  }));

  const existingMatch = await Match.findOne({ matchId }).lean();
  const summaries = (existingMatch?.inningsSummaries || match.inningsSummaries || []).map((s) => ({
    innings: s.innings,
    battingTeam: s.battingTeam,
    runs: s.runs,
    wickets: s.wickets,
    overs: s.overs,
    highlights: s.highlights || [],
    source: s.source || 'fallback',
    generatedAt: s.generatedAt || new Date()
  }));

  const snapshot = {
    matchId,
    cycle,
    title: match.title || scoreboard.title,
    shortTitle: match.shortTitle || scoreboard.shortTitle,
    oversPerInnings: match.oversPerInnings ?? scoreboard.oversPerInnings ?? 5,
    teams: {
      home: {
        name: match.teams?.home?.name || inningsSnapshot[0]?.battingTeam || 'Home',
        shortName: match.teams?.home?.shortName || inningsSnapshot[0]?.battingTeamShort || 'HOM'
      },
      away: {
        name: match.teams?.away?.name || inningsSnapshot[1]?.battingTeam || 'Away',
        shortName: match.teams?.away?.shortName || inningsSnapshot[1]?.battingTeamShort || 'AWY'
      }
    },
    outcomeType: outcome.outcomeType,
    winner: outcome.winner,
    margin: outcome.margin,
    result: outcome.result,
    innings: inningsSnapshot,
    inningsSummaries: summaries,
    ballCount,
    startedAt: match.startedAt || null,
    endedAt: match.endedAt || new Date()
  };

  try {
    const saved = await MatchHistory.findOneAndUpdate(
      { matchId, cycle },
      { $setOnInsert: snapshot },
      {
        upsert: true,
        returnDocument: 'after',
        runValidators: true
      }
    );
    return saved;
  } catch (err) {
    if (err.code === 11000) {
      return MatchHistory.findOne({ matchId, cycle });
    }
    throw err;
  }
}

export async function attachSummaryToHistory(matchId, cycle, summary) {
  if (!matchId || !cycle || !summary) return;
  try {
    await MatchHistory.updateOne(
      { matchId, cycle },
      { $pull: { inningsSummaries: { innings: summary.innings } } }
    );
    await MatchHistory.updateOne(
      { matchId, cycle },
      { $push: { inningsSummaries: summary } }
    );
  } catch (err) {
    console.warn('[history] Failed to attach innings summary:', err.message);
  }
}

export async function listMatchHistory(matchId, limit = 50) {
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 50));
  const records = await MatchHistory.find({ matchId })
    .sort({ endedAt: -1, cycle: -1 })
    .limit(safeLimit)
    .lean();

  return records.map(serializeHistorySummary);
}

export async function getMatchHistoryDetail(matchId, cycle) {
  const record = await MatchHistory.findOne({ matchId, cycle }).lean();
  if (!record) {
    throw new AppError(
      `Match history not found for ${matchId} (cycle ${cycle})`,
      404,
      'HISTORY_NOT_FOUND'
    );
  }

  const balls = await Ball.find({ matchId, cycle })
    .sort({ seq: 1 })
    .lean();

  return {
    match: {
      id: String(record._id),
      matchId: record.matchId,
      cycle: record.cycle,
      title: record.title,
      shortTitle: record.shortTitle,
      oversPerInnings: record.oversPerInnings,
      teams: record.teams,
      outcomeType: record.outcomeType,
      winner: record.winner ?? null,
      margin: record.margin ?? null,
      result: record.result,
      innings: record.innings || [],
      inningsSummaries: (record.inningsSummaries || [])
        .slice()
        .sort((a, b) => a.innings - b.innings)
        .map((s) => ({
          innings: s.innings,
          battingTeam: s.battingTeam,
          runs: s.runs,
          wickets: s.wickets,
          overs: s.overs,
          highlights: s.highlights || [],
          source: s.source || 'fallback',
          generatedAt: s.generatedAt ? new Date(s.generatedAt).toISOString() : null
        })),
      ballCount: record.ballCount ?? balls.length,
      startedAt: record.startedAt ? new Date(record.startedAt).toISOString() : null,
      endedAt: record.endedAt ? new Date(record.endedAt).toISOString() : null,
      balls: balls.map(serializeBall)
    }
  };
}
