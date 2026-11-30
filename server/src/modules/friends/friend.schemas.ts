import { z } from 'zod';

import { FRIEND_REQUEST_ACTIONS, FRIEND_REQUEST_DIRECTIONS } from '@studyshare/shared';

const objectIdSchema = z.string().regex(/^[0-9a-f]{24}$/i, 'Identifiant invalide');

export const friendParamsSchema = z.object({ userId: objectIdSchema });
export const friendRequestParamsSchema = z.object({ requestId: objectIdSchema });

export const sendFriendRequestSchema = z.object({ userId: objectIdSchema }).strict();

export const respondFriendRequestSchema = z
  .object({ action: z.enum(FRIEND_REQUEST_ACTIONS) })
  .strict();

export const listFriendRequestsQuerySchema = z.object({
  direction: z.enum(FRIEND_REQUEST_DIRECTIONS).default('received'),
});
