import { Router } from 'express';
import { z } from 'zod';
import { Match, Ball } from '../models/index.js';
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

export default router;
