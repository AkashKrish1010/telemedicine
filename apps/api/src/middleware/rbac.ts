import type { NextFunction, Request, Response } from 'express';
import type { Role } from '@telemed/schemas';
import { forbidden } from '../lib/http.js';

/** Factory: returns middleware that enforces the allowed roles. */
export function requireRole(...allowed: Role[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      forbidden(res, 'Authentication middleware must run first');
      return;
    }
    if (!allowed.includes(req.user.role)) {
      forbidden(
        res,
        `This action requires role: ${allowed.join(' or ')} (you are ${req.user.role})`,
      );
      return;
    }
    next();
  };
}
