import type { Request, Response } from 'express';

import { getAuthenticatedUser } from '../../core/middlewares/auth.middleware.js';
import { validated } from '../../core/middlewares/validate.middleware.js';
import { listUserSheets as listSheetsOfUser } from '../sheets/sheet-search.service.js';
import { toUser } from './user.mapper.js';
import {
  listUserSheetsQuerySchema,
  searchUsersQuerySchema,
  updateProfileSchema,
  userParamsSchema,
} from './user.schemas.js';
import * as userService from './user.service.js';
import * as userDirectory from './user-directory.service.js';

export async function updateMe(req: Request, res: Response): Promise<void> {
  const currentUser = getAuthenticatedUser(req);
  const changes = validated(updateProfileSchema, req.body);
  const user = await userService.updateProfile(currentUser.id, changes);
  res.json(toUser(user));
}

export function getMyQuota(req: Request, res: Response): void {
  res.json(userService.getQuota(getAuthenticatedUser(req)));
}

export async function search(req: Request, res: Response): Promise<void> {
  const { q } = validated(searchUsersQuerySchema, req.query);
  res.json(await userDirectory.searchUsers(getAuthenticatedUser(req), q));
}

export async function getProfile(req: Request, res: Response): Promise<void> {
  const { userId } = validated(userParamsSchema, req.params);
  res.json(await userDirectory.getUserProfile(getAuthenticatedUser(req), userId));
}

export async function listSheets(req: Request, res: Response): Promise<void> {
  const { userId } = validated(userParamsSchema, req.params);
  const query = validated(listUserSheetsQuerySchema, req.query);
  const me = getAuthenticatedUser(req);
  // Vérifie que l'utilisateur existe (404 sinon) avant de lister ses fiches.
  await userDirectory.getUserProfile(me, userId);
  res.json(await listSheetsOfUser(me, userId, query));
}
