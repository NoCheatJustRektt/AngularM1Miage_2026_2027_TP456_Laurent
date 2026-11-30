import { Router } from 'express';

import { requireAuth } from '../../core/middlewares/auth.middleware.js';
import { validate } from '../../core/middlewares/validate.middleware.js';
import { paginationQuerySchema } from '../sheets/sheet.schemas.js';
import * as activityController from './activity.controller.js';

export const activityRouter = Router();

activityRouter.get(
  '/feed',
  requireAuth,
  validate({ query: paginationQuerySchema }),
  activityController.feed,
);
