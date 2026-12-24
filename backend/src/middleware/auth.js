import { verifyToken } from '../utils/jwt.js';
import { AppError } from '../utils/AppError.js';

function extractBearerToken(req) {
  const header = req.headers.authorization;
  if (!header || typeof header !== 'string') return null;

  const [scheme, token] = header.trim().split(/\s+/);
  if (!scheme || scheme.toLowerCase() !== 'bearer' || !token) return null;
  return token;
}

function attachUserFromToken(token) {
  const decoded = verifyToken(token);
  if (!decoded || !decoded.sub) {
    throw new AppError('Invalid authentication token', 401, 'INVALID_TOKEN');
  }

  return {
    id: String(decoded.sub),
    email: decoded.email,
    name: decoded.name,
    role: decoded.role
  };
}

export function requireAuth(req, _res, next) {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      return next(new AppError('Authentication required', 401, 'AUTH_REQUIRED'));
    }

    req.user = attachUserFromToken(token);
    return next();
  } catch (err) {
    if (err instanceof AppError) return next(err);
    return next(new AppError('Invalid or expired token', 401, 'INVALID_TOKEN'));
  }
}

export function optionalAuth(req, _res, next) {
  try {
    const token = extractBearerToken(req);
    req.user = token ? attachUserFromToken(token) : null;
    return next();
  } catch {
    req.user = null;
    return next();
  }
}

export function requireRole(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError('Authentication required', 401, 'AUTH_REQUIRED'));
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new AppError('Forbidden: insufficient permissions', 403, 'FORBIDDEN')
      );
    }

    return next();
  };
}
