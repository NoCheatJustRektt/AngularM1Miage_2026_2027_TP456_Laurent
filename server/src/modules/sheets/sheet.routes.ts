import { Router } from 'express';

import { requireAuth } from '../../core/middlewares/auth.middleware.js';
import { uploadFiles } from '../../core/middlewares/upload.middleware.js';
import { validate } from '../../core/middlewares/validate.middleware.js';
import * as sheetController from './sheet.controller.js';
import {
  changeStatusSchema,
  createSheetSchema,
  listMySheetsQuerySchema,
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

// Les chemins fixes (/mine…) sont déclarés avant /:sheetId.
sheetsRouter.get('/mine', validate({ query: listMySheetsQuerySchema }), sheetController.listMine);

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
