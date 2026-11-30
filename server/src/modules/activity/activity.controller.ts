import type { Request, Response } from 'express';

import { getAuthenticatedUser } from '../../core/middlewares/auth.middleware.js';
import { validated } from '../../core/middlewares/validate.middleware.js';
import { paginationQuerySchema } from '../sheets/sheet.schemas.js';
import * as activityService from './activity.service.js';

export async function feed(req: Request, res: Response): Promise<void> {
  const query = validated(paginationQuerySchema, req.query);
  res.json(await activityService.getFeed(getAuthenticatedUser(req), query));
}
