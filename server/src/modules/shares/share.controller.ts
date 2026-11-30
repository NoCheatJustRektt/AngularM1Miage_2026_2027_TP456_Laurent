import type { Request, Response } from 'express';

import { getAuthenticatedUser } from '../../core/middlewares/auth.middleware.js';
import { validated } from '../../core/middlewares/validate.middleware.js';
import { sheetParamsSchema } from '../sheets/sheet.schemas.js';
import { createShareSchema, shareParamsSchema } from './share.schemas.js';
import * as shareService from './share.service.js';

export async function list(req: Request, res: Response): Promise<void> {
  const { sheetId } = validated(sheetParamsSchema, req.params);
  res.json(await shareService.listShares(getAuthenticatedUser(req), sheetId));
}

export async function create(req: Request, res: Response): Promise<void> {
  const { sheetId } = validated(sheetParamsSchema, req.params);
  const input = validated(createShareSchema, req.body);
  res.status(201).json(await shareService.createShare(getAuthenticatedUser(req), sheetId, input));
}

export async function revoke(req: Request, res: Response): Promise<void> {
  const { sheetId, shareId } = validated(shareParamsSchema, req.params);
  await shareService.revokeShare(getAuthenticatedUser(req), sheetId, shareId);
  res.status(204).end();
}
