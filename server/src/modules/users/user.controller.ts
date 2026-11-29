import type { Request, Response } from 'express';

import { getAuthenticatedUser } from '../../core/middlewares/auth.middleware.js';
import { validated } from '../../core/middlewares/validate.middleware.js';
import { toUser } from './user.mapper.js';
import { updateProfileSchema } from './user.schemas.js';
import * as userService from './user.service.js';

export async function updateMe(req: Request, res: Response): Promise<void> {
  const currentUser = getAuthenticatedUser(req);
  const changes = validated(updateProfileSchema, req.body);
  const user = await userService.updateProfile(currentUser.id, changes);
  res.json(toUser(user));
}

export function getMyQuota(req: Request, res: Response): void {
  res.json(userService.getQuota(getAuthenticatedUser(req)));
}
