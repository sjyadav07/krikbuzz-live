import { Router } from 'express';
import { z } from 'zod';
import { Match, Ball, PREDICTION_BUCKETS } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validateBody, validateQuery } from '../middleware/validate.js';
import { computeScoreboard, serializeBall } from '../services/scoreboardEngine.js';
import {
  emitSingleBall,
  startMatchSimulator,
  pauseMatchSimulator,
  resumeMatchSimulator,
  resetMatchSimulator,
  fastForwardInnings,
  isSimulatorActive
} from '../services/matchSimulator.js';
import {
  submitPrediction,
  getUserPredictions,
  getLeaderboard
} from '../services/predictionService.js';
import {
  getRecentChatMessages,
  postChatMessage,
  deleteChatMessage
} from '../services/chatService.js';
import {
  askTheMatch,
  getMatchSummaries
} from '../services/aiService.js';
import {
  listMatchHistory,
  getMatchHistoryDetail
} from '../services/matchHistoryService.js';
import { getWsStats } from '../services/wsHub.js';

const router = Router();

const ballsQuerySchema = z.object({
  since: z.coerce.number().int().min(0).optional(),
  lastSeq: z.coerce.number().int().min(0).optional(),
  fromSeq: z.coerce.number().int().min(0).optional()
});

const simulateBodySchema = z.object({
  action: z
    .enum(['ball', 'start', 'pause', 'resume', 'reset', 'fast_forward'])
    .default('ball'),
  hardReset: z.boolean().optional().default(false),
  intervalMs: z.coerce.number().int().min(500).max(30_000).optional()
});

const predictionBodySchema = z.object({
  innings: z.coerce.number().int().min(1).max(2),
  over: z.coerce.number().int().min(1).max(50),
  bucket: z.enum(PREDICTION_BUCKETS)
});

const chatQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).optional().default(50)
});

const chatBodySchema = z.object({
  text: z
    .string()
    .trim()
    .min(1, 'Message cannot be empty')
    .max(500, 'Message cannot exceed 500 characters')
});

const leaderboardQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).optional().default(50)
});

const askBodySchema = z.object({
  question: z
    .string()
    .trim()
    .min(2, 'Question must be at least 2 characters')
    .max(300, 'Question cannot exceed 300 characters')
});

const historyQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).optional().default(50)
});

router.get('/', async (_req, res, next) => {
  try {
    const matches = await Match.find({}).sort({ matchId: 1 }).exec();

    return res.status(200).json({
      matches: matches.map((match) => ({
        ...match.toPublicJSON(),
        simulatorActive: isSimulatorActive(match.matchId)
      }))
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const match = await Match.findOne({ matchId: req.params.id });
    if (!match) {
      return next(new AppError(`Match not found: ${req.params.id}`, 404, 'MATCH_NOT_FOUND'));
    }

    return res.status(200).json({
      match: {
        ...match.toPublicJSON(),
        simulatorActive: isSimulatorActive(match.matchId)
      },
      ws: getWsStats()
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/:id/scoreboard', async (req, res, next) => {
  try {
    const match = await Match.findOne({ matchId: req.params.id }).lean();
    if (!match) {
      return next(new AppError(`Match not found: ${req.params.id}`, 404, 'MATCH_NOT_FOUND'));
    }

    const cycleBalls = await Ball.find({
      matchId: req.params.id,
      cycle: match.cycle ?? 1
    })
      .sort({ seq: 1 })
      .lean();

    const scoreboard = computeScoreboard(match, cycleBalls);
    return res.status(200).json({ scoreboard });
  } catch (err) {
    return next(err);
  }
});

// Exact contract: GET /api/matches/:id/balls?since=<seq>
// Returns EVERY ball with seq > since, sorted ascending by seq.
router.get('/:id/balls', validateQuery(ballsQuerySchema), async (req, res, next) => {
  try {
    const matchId = req.params.id;
    const match = await Match.findOne({ matchId }).lean();
    if (!match) {
      return next(new AppError(`Match not found: ${matchId}`, 404, 'MATCH_NOT_FOUND'));
    }

    const since = req.query.since ?? req.query.lastSeq ?? req.query.fromSeq ?? 0;
    const balls = await Ball.find({
      matchId,
      seq: { $gt: since }
    })
      .sort({ seq: 1 })
      .lean();

    return res.status(200).json({
      balls: balls.map(serializeBall)
    });
  } catch (err) {
    return next(err);
  }
});

// Exact contract: POST /api/matches/:id/simulate (Admin ONLY, HTTP 403 for fans)
router.post(
  '/:id/simulate',
  requireAuth,
  requireRole('admin'),
  validateBody(simulateBodySchema),
  async (req, res, next) => {
    try {
      const matchId = req.params.id;
      const { action, hardReset, intervalMs } = req.body;

      let result;
      switch (action) {
        case 'ball':
          result = await emitSingleBall(matchId);
          break;
        case 'start':
          result = await startMatchSimulator(matchId, intervalMs);
          break;
        case 'pause':
          result = await pauseMatchSimulator(matchId);
          break;
        case 'resume':
          result = await resumeMatchSimulator(matchId, intervalMs);
          break;
        case 'reset':
          result = await resetMatchSimulator(matchId, { hardReset });
          break;
        case 'fast_forward':
          result = await fastForwardInnings(matchId);
          break;
        default:
          return next(new AppError(`Unsupported action: ${action}`, 400, 'INVALID_ACTION'));
      }

      return res.status(200).json({
        action,
        ...result
      });
    } catch (err) {
      return next(err);
    }
  }
);

// Exact contract: POST /api/matches/:id/predictions (Auth required)
router.post(
  '/:id/predictions',
  requireAuth,
  validateBody(predictionBodySchema),
  async (req, res, next) => {
    try {
      const prediction = await submitPrediction({
        matchId: req.params.id,
        user: req.user,
        innings: req.body.innings,
        over: req.body.over,
        bucket: req.body.bucket
      });

      return res.status(201).json({ prediction });
    } catch (err) {
      return next(err);
    }
  }
);

// Logged-in fan's predictions & score summary
router.get('/:id/predictions/me', requireAuth, async (req, res, next) => {
  try {
    const match = await Match.findOne({ matchId: req.params.id }).lean();
    if (!match) {
      return next(new AppError(`Match not found: ${req.params.id}`, 404, 'MATCH_NOT_FOUND'));
    }

    const result = await getUserPredictions(req.params.id, req.user.id);
    return res.status(200).json(result);
  } catch (err) {
    return next(err);
  }
});

// Exact contract: GET /api/matches/:id/leaderboard
router.get(
  '/:id/leaderboard',
  validateQuery(leaderboardQuerySchema),
  async (req, res, next) => {
    try {
      const match = await Match.findOne({ matchId: req.params.id }).lean();
      if (!match) {
        return next(new AppError(`Match not found: ${req.params.id}`, 404, 'MATCH_NOT_FOUND'));
      }

      const leaderboard = await getLeaderboard(req.params.id, req.query.limit);
      return res.status(200).json({ leaderboard });
    } catch (err) {
      return next(err);
    }
  }
);

// Recent chat messages
router.get('/:id/chat', validateQuery(chatQuerySchema), async (req, res, next) => {
  try {
    const messages = await getRecentChatMessages(req.params.id, req.query.limit);
    return res.status(200).json({ messages });
  } catch (err) {
    return next(err);
  }
});

// Exact contract: POST /api/matches/:id/chat (Auth required, 5 msgs / 10s, moderation -> 422)
router.post(
  '/:id/chat',
  requireAuth,
  validateBody(chatBodySchema),
  async (req, res, next) => {
    try {
      const message = await postChatMessage({
        matchId: req.params.id,
        user: req.user,
        text: req.body.text
      });

      return res.status(201).json({ message });
    } catch (err) {
      return next(err);
    }
  }
);

// Delete chat message: allowed for admin OR message owner (403 otherwise)
router.delete(
  '/:id/chat/:messageId',
  requireAuth,
  async (req, res, next) => {
    try {
      const result = await deleteChatMessage({
        matchId: req.params.id,
        messageId: req.params.messageId,
        user: req.user
      });

      return res.status(200).json(result);
    } catch (err) {
      return next(err);
    }
  }
);

// Grounded "Ask the Match" (Step 4: auth required, verified MongoDB context only)
router.post(
  '/:id/ask',
  requireAuth,
  validateBody(askBodySchema),
  async (req, res, next) => {
    try {
      const result = await askTheMatch({
        matchId: req.params.id,
        question: req.body.question
      });

      return res.status(200).json(result);
    } catch (err) {
      return next(err);
    }
  }
);

// AI innings summaries (3 grounded highlights per completed innings)
router.get('/:id/summary', async (req, res, next) => {
  try {
    const result = await getMatchSummaries(req.params.id);
    return res.status(200).json(result);
  } catch (err) {
    return next(err);
  }
});

// Read-only completed match history list (newest first)
router.get('/:id/history', validateQuery(historyQuerySchema), async (req, res, next) => {
  try {
    const history = await listMatchHistory(req.params.id, req.query.limit);
    return res.status(200).json({ history });
  } catch (err) {
    return next(err);
  }
});

// Read-only full snapshot + ball-by-ball commentary for a completed match cycle
router.get('/:id/history/:cycle', async (req, res, next) => {
  try {
    const cycle = Number(req.params.cycle);
    if (!Number.isInteger(cycle) || cycle < 1) {
      return next(new AppError('Invalid cycle identifier', 400, 'INVALID_CYCLE'));
    }

    const detail = await getMatchHistoryDetail(req.params.id, cycle);
    return res.status(200).json(detail);
  } catch (err) {
    return next(err);
  }
});

export default router;
