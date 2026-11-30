import { Router } from 'express';

import { requireAuth } from '../../core/middlewares/auth.middleware.js';
import { validate } from '../../core/middlewares/validate.middleware.js';
import * as groupController from './group.controller.js';
import {
  addMemberSchema,
  createGroupSchema,
  groupMemberParamsSchema,
  groupParamsSchema,
  listGroupSheetsQuerySchema,
  updateGroupSchema,
} from './group.schemas.js';

export const groupsRouter = Router();

groupsRouter.use(requireAuth);

groupsRouter.get('/', groupController.list);
groupsRouter.post('/', validate({ body: createGroupSchema }), groupController.create);

groupsRouter.get('/:groupId', validate({ params: groupParamsSchema }), groupController.getOne);
groupsRouter.patch(
  '/:groupId',
  validate({ params: groupParamsSchema, body: updateGroupSchema }),
  groupController.update,
);
groupsRouter.delete('/:groupId', validate({ params: groupParamsSchema }), groupController.remove);

groupsRouter.post(
  '/:groupId/members',
  validate({ params: groupParamsSchema, body: addMemberSchema }),
  groupController.addMember,
);
groupsRouter.delete(
  '/:groupId/members/:userId',
  validate({ params: groupMemberParamsSchema }),
  groupController.removeMember,
);

groupsRouter.get(
  '/:groupId/sheets',
  validate({ params: groupParamsSchema, query: listGroupSheetsQuerySchema }),
  groupController.listSheets,
);
