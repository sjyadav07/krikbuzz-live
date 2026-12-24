import { AppError } from '../utils/AppError.js';

function formatZodIssues(issues) {
  return issues.map((issue) => ({
    field: issue.path.join('.') || 'body',
    message: issue.message
  }));
}

export function validateBody(schema) {
  return (req, _res, next) => {
    const result = schema.safeParse(req.body ?? {});
    if (!result.success) {
      return next(
        new AppError(
          'Validation failed',
          400,
          'VALIDATION_ERROR',
          formatZodIssues(result.error.issues)
        )
      );
    }
    req.body = result.data;
    return next();
  };
}

export function validateQuery(schema) {
  return (req, _res, next) => {
    const result = schema.safeParse(req.query ?? {});
    if (!result.success) {
      return next(
        new AppError(
          'Invalid query parameters',
          400,
          'VALIDATION_ERROR',
          formatZodIssues(result.error.issues)
        )
      );
    }
    req.query = result.data;
    return next();
  };
}
