import { Router } from 'express';

import { requireAuth, requireRole } from '../../core/middlewares/auth.middleware.js';
import { validate } from '../../core/middlewares/validate.middleware.js';
import { paginationQuerySchema, sheetParamsSchema } from '../sheets/sheet.schemas.js';
import * as moderationController from './moderation.controller.js';
import { createReportSchema, moderationDecisionSchema } from './moderation.schemas.js';

/** File de modération : /api/moderation/*, réservée aux modérateurs. */
export const moderationRouter = Router();

moderationRouter.use(requireAuth, requireRole('moderator'));

moderationRouter.get(
  '/sheets',
  validate({ query: paginationQuerySchema }),
  moderationController.queue,
);
moderationRouter.patch(
  '/sheets/:sheetId',
  validate({ params: sheetParamsSchema, body: moderationDecisionSchema }),
  moderationController.decide,
);

/**
 * Signalement d'une fiche : /api/sheets/:sheetId/reports, monté par sheet.routes.ts
 * (après requireAuth). mergeParams : :sheetId vient du routeur parent.
 */
export const reportsRouter = Router({ mergeParams: true });

reportsRouter.post(
  '/',
  validate({ params: sheetParamsSchema, body: createReportSchema }),
  moderationController.report,
);
