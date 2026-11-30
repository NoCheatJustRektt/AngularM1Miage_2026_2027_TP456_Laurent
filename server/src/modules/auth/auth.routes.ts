import { Router } from 'express';

import { requireAuth } from '../../core/middlewares/auth.middleware.js';
import { createRateLimit } from '../../core/middlewares/rate-limit.middleware.js';
import { validate } from '../../core/middlewares/validate.middleware.js';
import * as authController from './auth.controller.js';
import { loginSchema, registerSchema } from './auth.schemas.js';

const MINUTE_MS = 60_000;

/**
 * Crée le routeur d'authentification. C'est une fonction (et non un routeur partagé) pour que
 * chaque application créée par createApp() ait ses propres compteurs de tentatives.
 */
export function createAuthRouter(): Router {
  const router = Router();

  router.post(
    '/register',
    createRateLimit({
      windowMs: 60 * MINUTE_MS,
      limit: 10,
      message: "Trop d'inscriptions depuis cette adresse. Réessayez dans une heure.",
    }),
    validate({ body: registerSchema }),
    authController.register,
  );

  router.post(
    '/login',
    createRateLimit({
      windowMs: 15 * MINUTE_MS,
      limit: 10,
      message: 'Trop de tentatives de connexion. Réessayez dans 15 minutes.',
    }),
    validate({ body: loginSchema }),
    authController.login,
  );

  router.get('/me', requireAuth, authController.me);

  return router;
}
