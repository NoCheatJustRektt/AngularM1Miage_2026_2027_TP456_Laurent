import { Router } from 'express';

import { requireAuth } from '../../core/middlewares/auth.middleware.js';
import { uploadFiles } from '../../core/middlewares/upload.middleware.js';
import { validate } from '../../core/middlewares/validate.middleware.js';
import { reportsRouter } from '../moderation/moderation.routes.js';
import { sharesRouter } from '../shares/share.routes.js';
import * as sheetController from './sheet.controller.js';
import {
  changeStatusSchema,
  createSheetSchema,
  listMySheetsQuerySchema,
  paginationQuerySchema,
  recentSheetsQuerySchema,
  searchSheetsQuerySchema,
  sheetFileParamsSchema,
  sheetParamsSchema,
  updateSheetSchema,
} from './sheet.schemas.js';

export const sheetsRouter = Router();

// Toutes les routes exigent une connexion, vérifiée avant de recevoir le moindre fichier.
sheetsRouter.use(requireAuth);

sheetsRouter.post(
  '/',
  uploadFiles(),
  validate({ body: createSheetSchema }),
  sheetController.create,
);

// Les chemins fixes (/mine, /recent, /search, /shared-with-me) sont déclarés avant /:sheetId.
sheetsRouter.get('/mine', validate({ query: listMySheetsQuerySchema }), sheetController.listMine);
sheetsRouter.get(
  '/recent',
  validate({ query: recentSheetsQuerySchema }),
  sheetController.listRecent,
);
sheetsRouter.get('/search', validate({ query: searchSheetsQuerySchema }), sheetController.search);
sheetsRouter.get(
  '/shared-with-me',
  validate({ query: paginationQuerySchema }),
  sheetController.listSharedWithMe,
);

sheetsRouter.get('/:sheetId', validate({ params: sheetParamsSchema }), sheetController.getOne);

sheetsRouter.patch(
  '/:sheetId',
  validate({ params: sheetParamsSchema, body: updateSheetSchema }),
  sheetController.update,
);

sheetsRouter.delete('/:sheetId', validate({ params: sheetParamsSchema }), sheetController.remove);

sheetsRouter.patch(
  '/:sheetId/status',
  validate({ params: sheetParamsSchema, body: changeStatusSchema }),
  sheetController.changeStatus,
);

sheetsRouter.post(
  '/:sheetId/files',
  validate({ params: sheetParamsSchema }),
  uploadFiles(),
  sheetController.addFiles,
);

sheetsRouter.delete(
  '/:sheetId/files/:fileId',
  validate({ params: sheetFileParamsSchema }),
  sheetController.removeFile,
);

sheetsRouter.get(
  '/:sheetId/files/:fileId/download',
  validate({ params: sheetFileParamsSchema }),
  sheetController.download,
);

// Partages d'une fiche (propriétaire) : /api/sheets/:sheetId/shares.
sheetsRouter.use('/:sheetId/shares', sharesRouter);

// Signalement d'une fiche : /api/sheets/:sheetId/reports.
sheetsRouter.use('/:sheetId/reports', reportsRouter);
