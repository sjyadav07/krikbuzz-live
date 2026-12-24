import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

export function signToken(user) {
  const payload = {
    sub: String(user._id ?? user.id),
    email: user.email,
    name: user.name,
    role: user.role
  };

  return jwt.sign(payload, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN,
    algorithm: 'HS256'
  });
}

export function verifyToken(token) {
  return jwt.verify(token, env.JWT_SECRET, {
    algorithms: ['HS256']
  });
}
