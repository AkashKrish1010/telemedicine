import type { Response } from 'express';
import { ZodError, type ZodSchema } from 'zod';

export function badRequest(res: Response, message: string, issues?: unknown) {
  return res.status(400).json({ error: message, issues });
}

export function unauthorized(res: Response, message = 'Authentication required') {
  return res.status(401).json({ error: message });
}

export function forbidden(res: Response, message = 'You do not have permission for this action') {
  return res.status(403).json({ error: message });
}

export function notFound(res: Response, message = 'Resource not found') {
  return res.status(404).json({ error: message });
}

export function serverError(res: Response, err: unknown) {
  console.error('[api]', err);
  return res.status(500).json({ error: 'Internal server error' });
}

/** Parse and validate a request body; on failure respond 400 and return null. */
export function parseBody<T>(res: Response, schema: ZodSchema<T>, body: unknown): T | null {
  try {
    return schema.parse(body);
  } catch (err) {
    if (err instanceof ZodError) {
      badRequest(res, 'Validation failed', err.flatten());
      return null;
    }
    throw err;
  }
}
