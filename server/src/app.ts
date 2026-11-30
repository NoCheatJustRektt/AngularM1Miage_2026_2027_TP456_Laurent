import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';

import { env } from './config/env.js';
import { errorHandler } from './core/middlewares/error-handler.middleware.js';
import { notFound } from './core/middlewares/not-found.middleware.js';
import { registerActivityListeners } from './modules/activity/activity.listeners.js';
import { activityRouter } from './modules/activity/activity.routes.js';
import { createAuthRouter } from './modules/auth/auth.routes.js';
import { friendsRouter } from './modules/friends/friend.routes.js';
import { groupsRouter } from './modules/groups/group.routes.js';
import { healthRouter } from './modules/health/health.routes.js';
import { registerModerationListeners } from './modules/moderation/moderation.listeners.js';
import { moderationRouter } from './modules/moderation/moderation.routes.js';
import { sheetsRouter } from './modules/sheets/sheet.routes.js';
import { usersRouter } from './modules/users/user.routes.js';
import { getStorage } from './storage/index.js';
import { MEMORY_DOWNLOAD_PATH, MemoryStorage } from './storage/memory.storage.js';
import { createMemoryDownloadRouter } from './storage/memory-download.routes.js';

/** Crée l'application Express sans la démarrer (utilisée telle quelle par les tests). */
export function createApp(): Express {
  // Le fil d'activité écoute les événements des autres modules (sans effet si c'est déjà fait).
  registerActivityListeners();
  registerModerationListeners();
  const app = express();

  // Sur Render, l'API est derrière un proxy : l'adresse IP réelle (limitation des tentatives)
  // est dans l'en-tête X-Forwarded-For.
  if (env.NODE_ENV === 'production') {
    app.set('trust proxy', 1);
  }

  app.use(helmet());
  app.use(cors({ origin: env.CORS_ORIGIN }));
  app.use(express.json({ limit: '100kb' }));

  app.use('/api/health', healthRouter);
  app.use('/api/auth', createAuthRouter());
  app.use('/api/users', usersRouter);
  app.use('/api/sheets', sheetsRouter);
  app.use('/api/friends', friendsRouter);
  app.use('/api/groups', groupsRouter);
  app.use('/api/activity', activityRouter);
  app.use('/api/moderation', moderationRouter);

  // Stockage en mémoire (développement, tests) : l'API sert elle-même les liens signés.
  const storage = getStorage();
  if (storage instanceof MemoryStorage) {
    app.use(MEMORY_DOWNLOAD_PATH, createMemoryDownloadRouter(storage));
  }

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
