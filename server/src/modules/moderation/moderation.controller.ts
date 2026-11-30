import type { Request, Response } from 'express';

import { getAuthenticatedUser } from '../../core/middlewares/auth.middleware.js';
import { validated } from '../../core/middlewares/validate.middleware.js';
import { paginationQuerySchema, sheetParamsSchema } from '../sheets/sheet.schemas.js';
import { createReportSchema, moderationDecisionSchema } from './moderation.schemas.js';
import * as moderationService from './moderation.service.js';

export async function report(req: Request, res: Response): Promise<void> {
  const { sheetId } = validated(sheetParamsSchema, req.params);
  const input = validated(createReportSchema, req.body);
  res
    .status(201)
    .json(await moderationService.reportSheet(getAuthenticatedUser(req), sheetId, input));
}

export async function queue(req: Request, res: Response): Promise<void> {
  res.json(
    await moderationService.listModerationQueue(validated(paginationQuerySchema, req.query)),
  );
}

export async function decide(req: Request, res: Response): Promise<void> {
  const { sheetId } = validated(sheetParamsSchema, req.params);
  const { decision } = validated(moderationDecisionSchema, req.body);
  res.json(await moderationService.decide(getAuthenticatedUser(req), sheetId, decision));
}
