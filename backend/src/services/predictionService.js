import { Ball, Match, Prediction, PREDICTION_BUCKETS } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { broadcastMatchEvent } from './wsHub.js';

export function runsToBucket(runs) {
  const safeRuns = Math.max(0, Number(runs) || 0);
  if (safeRuns <= 5) return '0-5';
  if (safeRuns <= 10) return '6-10';
  return '11+';
}

export function scorePredictionBucket(predictedBucket, actualBucket) {
  const predictedIdx = PREDICTION_BUCKETS.indexOf(predictedBucket);
  const actualIdx = PREDICTION_BUCKETS.indexOf(actualBucket);

  if (predictedIdx === -1 || actualIdx === -1) return 0;

  const distance = Math.abs(predictedIdx - actualIdx);
  if (distance === 0) return 10; // Exact bucket
  if (distance === 1) return 3;  // Adjacent bucket (0-5 <-> 6-10, 6-10 <-> 11+)
  return 0;
}

export function serializePrediction(doc) {
  const p = doc?.toObject ? doc.toObject() : doc;
  return {
    id: String(p._id ?? p.id),
    matchId: p.matchId,
    userId: String(p.userId),
    userName: p.userName,
    innings: p.innings,
    over: p.over,
    bucket: p.bucket,
    status: p.status,
    actualRuns: p.actualRuns ?? null,
    actualBucket: p.actualBucket ?? null,
    points: p.points ?? 0,
    createdAt: p.createdAt ? new Date(p.createdAt).toISOString() : undefined,
    updatedAt: p.updatedAt ? new Date(p.updatedAt).toISOString() : undefined
  };
}

export async function isOverLocked({ matchId, cycle, innings, over, match }) {
  if (!match) {
    throw new AppError(`Match not found: ${matchId}`, 404, 'MATCH_NOT_FOUND');
  }

  if (match.status === 'completed') {
    return { locked: true, reason: 'Match has already completed' };
  }

  if (innings < match.currentInnings) {
    return { locked: true, reason: `Innings ${innings} has already finished` };
  }

  if (match.status === 'innings_break' && innings === 1) {
    return { locked: true, reason: 'Innings 1 has already finished' };
  }

  if (over > match.oversPerInnings) {
    throw new AppError(
      `Over ${over} exceeds match limit of ${match.oversPerInnings} overs`,
      400,
      'INVALID_OVER'
    );
  }

  // Lock immediately once the first delivery of that over has been recorded in current cycle
  const existingBall = await Ball.exists({
    matchId,
    cycle: cycle ?? match.cycle ?? 1,
    innings,
    over
  });

  if (existingBall) {
    return {
      locked: true,
      reason: `Over ${over} of innings ${innings} has already started`
    };
  }

  return { locked: false, reason: null };
}

export async function submitPrediction({ matchId, user, innings, over, bucket }) {
  const match = await Match.findOne({ matchId }).lean();
  if (!match) {
    throw new AppError(`Match not found: ${matchId}`, 404, 'MATCH_NOT_FOUND');
  }

  const lockCheck = await isOverLocked({
    matchId,
    cycle: match.cycle ?? 1,
    innings,
    over,
    match
  });

  if (lockCheck.locked) {
    throw new AppError(lockCheck.reason, 409, 'OVER_LOCKED');
  }

  const duplicate = await Prediction.exists({
    matchId,
    userId: user.id,
    innings,
    over
  });

  if (duplicate) {
    throw new AppError(
      `You have already submitted a prediction for innings ${innings}, over ${over}`,
      409,
      'DUPLICATE_PREDICTION'
    );
  }

  try {
    const prediction = await Prediction.create({
      matchId,
      userId: user.id,
      userName: user.name,
      innings,
      over,
      bucket,
      status: 'pending',
      points: 0
    });

    return serializePrediction(prediction);
  } catch (err) {
    if (err.code === 11000) {
      throw new AppError(
        `You have already submitted a prediction for innings ${innings}, over ${over}`,
        409,
        'DUPLICATE_PREDICTION'
      );
    }
    throw err;
  }
}

export async function getUserPredictions(matchId, userId) {
  const predictions = await Prediction.find({ matchId, userId })
    .sort({ innings: -1, over: -1, createdAt: -1 })
    .lean();

  const serialized = predictions.map(serializePrediction);

  const summary = serialized.reduce(
    (acc, p) => {
      if (p.status === 'scored') {
        acc.scoredCount += 1;
        acc.totalPoints += p.points;
        if (p.points === 10) acc.correctCount += 1;
        else if (p.points === 3) acc.adjacentCount += 1;
      } else {
        acc.pendingCount += 1;
      }
      return acc;
    },
    { totalPoints: 0, correctCount: 0, adjacentCount: 0, pendingCount: 0, scoredCount: 0 }
  );

  return { predictions: serialized, summary };
}

export async function getLeaderboard(matchId, limit = 50) {
  const predictions = await Prediction.find({ matchId })
    .sort({ updatedAt: -1 })
    .lean();

  const userMap = new Map();

  for (const p of predictions) {
    const key = String(p.userId);
    if (!userMap.has(key)) {
      userMap.set(key, {
        userId: key,
        name: p.userName,
        userName: p.userName,
        totalPoints: 0,
        correctPredictions: 0,
        adjacentPredictions: 0,
        totalPredictions: 0,
        scoredPredictions: 0,
        recentResults: []
      });
    }

    const entry = userMap.get(key);
    entry.totalPredictions += 1;

    if (p.status === 'scored') {
      entry.scoredPredictions += 1;
      entry.totalPoints += p.points ?? 0;
      if (p.points === 10) entry.correctPredictions += 1;
      else if (p.points === 3) entry.adjacentPredictions += 1;

      if (entry.recentResults.length < 5) {
        entry.recentResults.push({
          innings: p.innings,
          over: p.over,
          bucket: p.bucket,
          actualBucket: p.actualBucket,
          actualRuns: p.actualRuns,
          points: p.points
        });
      }
    }
  }

  const ranked = Array.from(userMap.values())
    .sort(
      (a, b) =>
        b.totalPoints - a.totalPoints ||
        b.correctPredictions - a.correctPredictions ||
        b.adjacentPredictions - a.adjacentPredictions ||
        a.name.localeCompare(b.name)
    )
    .slice(0, limit)
    .map((entry, idx) => ({
      rank: idx + 1,
      ...entry
    }));

  return ranked;
}

export async function scoreOverPredictions({ matchId, innings, over, actualRuns }) {
  const pending = await Prediction.find({
    matchId,
    innings,
    over,
    status: 'pending'
  });

  if (pending.length === 0) {
    return { scoredCount: 0, results: [] };
  }

  const actualBucket = runsToBucket(actualRuns);
  const results = [];

  for (const pred of pending) {
    const points = scorePredictionBucket(pred.bucket, actualBucket);
    pred.status = 'scored';
    pred.actualRuns = actualRuns;
    pred.actualBucket = actualBucket;
    pred.points = points;
    await pred.save();

    results.push({
      predictionId: pred._id.toString(),
      userId: String(pred.userId),
      userName: pred.userName,
      bucket: pred.bucket,
      actualBucket,
      actualRuns,
      points
    });
  }

  const leaderboard = await getLeaderboard(matchId);

  await broadcastMatchEvent(matchId, {
    type: 'prediction_result',
    matchId,
    innings,
    over,
    actualRuns,
    actualBucket,
    results,
    leaderboard,
    timestamp: new Date().toISOString()
  });

  return { scoredCount: results.length, actualBucket, results, leaderboard };
}
