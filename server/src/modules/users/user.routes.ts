import { Router } from 'express';

import { requireAuth } from '../../core/middlewares/auth.middleware.js';
import { validate } from '../../core/middlewares/validate.middleware.js';
import * as userController from './user.controller.js';
import { updateProfileSchema } from './user.schemas.js';

export const usersRouter = Router();

usersRouter.patch(
  '/me',
  requireAuth,
  validate({ body: updateProfileSchema }),
  userController.updateMe,
);

usersRouter.get('/me/quota', requireAuth, userController.getMyQuota);
