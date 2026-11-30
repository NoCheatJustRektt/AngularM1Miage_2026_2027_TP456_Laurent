import type { RequestHandler } from 'express';
import { rateLimit } from 'express-rate-limit';

import { AppError } from '../errors.js';

interface RateLimitOptions {
  windowMs: number;
  limit: number;
  /** Message renvoyé (en français) quand la limite est atteinte. */
  message: string;
}

/** Limite le nombre de requêtes par adresse IP ; au-delà, 429 TOO_MANY_REQUESTS. */
export function createRateLimit({ windowMs, limit, message }: RateLimitOptions): RequestHandler {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, _res, next) => {
      next(new AppError(429, 'TOO_MANY_REQUESTS', message));
    },
  });
}
