import { Router } from 'express';

import { requireAuth } from '../../core/middlewares/auth.middleware.js';
import { validate } from '../../core/middlewares/validate.middleware.js';
import * as friendController from './friend.controller.js';
import {
  friendParamsSchema,
  friendRequestParamsSchema,
  listFriendRequestsQuerySchema,
  respondFriendRequestSchema,
  sendFriendRequestSchema,
} from './friend.schemas.js';

export const friendsRouter = Router();

friendsRouter.use(requireAuth);

friendsRouter.get('/', friendController.list);

// Les chemins fixes (/requests) sont déclarés avant /:userId.
friendsRouter.get(
  '/requests',
  validate({ query: listFriendRequestsQuerySchema }),
  friendController.listRequests,
);
friendsRouter.post(
  '/requests',
  validate({ body: sendFriendRequestSchema }),
  friendController.sendRequest,
);
friendsRouter.patch(
  '/requests/:requestId',
  validate({ params: friendRequestParamsSchema, body: respondFriendRequestSchema }),
  friendController.respondToRequest,
);
friendsRouter.delete(
  '/requests/:requestId',
  validate({ params: friendRequestParamsSchema }),
  friendController.cancelRequest,
);

friendsRouter.delete('/:userId', validate({ params: friendParamsSchema }), friendController.remove);
