import { Router } from 'express';

import { requireAuth } from '../../core/middlewares/auth.middleware.js';
import { validate } from '../../core/middlewares/validate.middleware.js';
import * as userController from './user.controller.js';
import {
  listUserSheetsQuerySchema,
  searchUsersQuerySchema,
  updateProfileSchema,
  userParamsSchema,
} from './user.schemas.js';

export const usersRouter = Router();

usersRouter.patch(
  '/me',
  requireAuth,
  validate({ body: updateProfileSchema }),
  userController.updateMe,
);

usersRouter.get('/me/quota', requireAuth, userController.getMyQuota);

// Les chemins fixes (/me, /search) sont déclarés avant /:userId.
usersRouter.get(
  '/search',
  requireAuth,
  validate({ query: searchUsersQuerySchema }),
  userController.search,
);

usersRouter.get(
  '/:userId',
  requireAuth,
  validate({ params: userParamsSchema }),
  userController.getProfile,
);

usersRouter.get(
  '/:userId/sheets',
  requireAuth,
  validate({ params: userParamsSchema, query: listUserSheetsQuerySchema }),
  userController.listSheets,
);
