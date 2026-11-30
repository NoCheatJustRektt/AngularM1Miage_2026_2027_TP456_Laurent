import type { Request, Response } from 'express';

import { getAuthenticatedUser } from '../../core/middlewares/auth.middleware.js';
import { validated } from '../../core/middlewares/validate.middleware.js';
import {
  friendParamsSchema,
  friendRequestParamsSchema,
  listFriendRequestsQuerySchema,
  respondFriendRequestSchema,
  sendFriendRequestSchema,
} from './friend.schemas.js';
import * as friendService from './friend.service.js';

function getRequestId(req: Request): string {
  return validated(friendRequestParamsSchema, req.params).requestId;
}

export async function list(req: Request, res: Response): Promise<void> {
  res.json(await friendService.listFriends(getAuthenticatedUser(req)));
}

export async function remove(req: Request, res: Response): Promise<void> {
  const { userId } = validated(friendParamsSchema, req.params);
  await friendService.removeFriend(getAuthenticatedUser(req), userId);
  res.status(204).end();
}

export async function listRequests(req: Request, res: Response): Promise<void> {
  const { direction } = validated(listFriendRequestsQuerySchema, req.query);
  res.json(await friendService.listFriendRequests(getAuthenticatedUser(req), direction));
}

export async function sendRequest(req: Request, res: Response): Promise<void> {
  const { userId } = validated(sendFriendRequestSchema, req.body);
  res.status(201).json(await friendService.sendFriendRequest(getAuthenticatedUser(req), userId));
}

export async function respondToRequest(req: Request, res: Response): Promise<void> {
  const { action } = validated(respondFriendRequestSchema, req.body);
  res.json(
    await friendService.respondToFriendRequest(
      getAuthenticatedUser(req),
      getRequestId(req),
      action,
    ),
  );
}

export async function cancelRequest(req: Request, res: Response): Promise<void> {
  await friendService.cancelFriendRequest(getAuthenticatedUser(req), getRequestId(req));
  res.status(204).end();
}
