import { Router } from 'express';

import { validate } from '../../core/middlewares/validate.middleware.js';
import { sheetParamsSchema } from '../sheets/sheet.schemas.js';
import * as shareController from './share.controller.js';
import { createShareSchema, shareParamsSchema } from './share.schemas.js';

/**
 * Routes imbriquées /api/sheets/:sheetId/shares, montées par sheet.routes.ts
 * (après requireAuth). mergeParams : :sheetId vient du routeur parent.
 */
export const sharesRouter = Router({ mergeParams: true });

sharesRouter.get('/', validate({ params: sheetParamsSchema }), shareController.list);
sharesRouter.post(
  '/',
  validate({ params: sheetParamsSchema, body: createShareSchema }),
  shareController.create,
);
sharesRouter.delete('/:shareId', validate({ params: shareParamsSchema }), shareController.revoke);
