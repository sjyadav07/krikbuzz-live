import { Router } from 'express';
import { Match } from '../models/index.js';
import { AppError } from '../utils/AppError.js';

const router = Router();

router.get('/', async (_req, res, next) => {
  try {
    const matches = await Match.find({})
      .sort({ matchId: 1 })
      .exec();

    return res.status(200).json({
      matches: matches.map((match) => match.toPublicJSON())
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

    return res.status(200).json({ match: match.toPublicJSON() });
  } catch (err) {
    return next(err);
  }
});

export default router;
