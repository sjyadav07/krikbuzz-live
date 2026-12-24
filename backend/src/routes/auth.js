import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { User } from '../models/index.js';
import { signToken } from '../utils/jwt.js';
import { AppError } from '../utils/AppError.js';
import { validateBody } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

// Unknown fields (including any client-sent `role`) are stripped by Zod
// and `role: 'fan'` is hardcoded when persisting.
const signupSchema = z.object({
  email: z.string().trim().email('Valid email is required').max(160).toLowerCase(),
  password: z
    .string()
    .min(6, 'Password must be at least 6 characters')
    .max(128, 'Password is too long'),
  name: z
    .string()
    .trim()
    .min(2, 'Name must be at least 2 characters')
    .max(80, 'Name is too long')
});

const loginSchema = z.object({
  email: z.string().trim().email('Valid email is required').max(160).toLowerCase(),
  password: z.string().min(1, 'Password is required').max(128)
});

router.post('/signup', validateBody(signupSchema), async (req, res, next) => {
  try {
    const { email, password, name } = req.body;

    const existing = await User.findOne({ email }).lean();
    if (existing) {
      return next(new AppError('Email is already registered', 409, 'EMAIL_EXISTS'));
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const user = await User.create({
      email,
      passwordHash,
      name,
      role: 'fan'
    });

    const token = signToken(user);
    return res.status(201).json({
      token,
      user: user.toPublicJSON()
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/login', validateBody(loginSchema), async (req, res, next) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user) {
      return next(new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS'));
    }

    const matches = await bcrypt.compare(password, user.passwordHash);
    if (!matches) {
      return next(new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS'));
    }

    const token = signToken(user);
    return res.status(200).json({
      token,
      user: user.toPublicJSON()
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      return next(new AppError('User no longer exists', 404, 'USER_NOT_FOUND'));
    }
    return res.status(200).json({ user: user.toPublicJSON() });
  } catch (err) {
    return next(err);
  }
});

export default router;
