import type { Request, Response } from 'express';

import { getAuthenticatedUser } from '../../core/middlewares/auth.middleware.js';
import { validated } from '../../core/middlewares/validate.middleware.js';
import {
  addMemberSchema,
  createGroupSchema,
  groupMemberParamsSchema,
  groupParamsSchema,
  listGroupSheetsQuerySchema,
  updateGroupSchema,
} from './group.schemas.js';
import * as groupService from './group.service.js';

function getGroupId(req: Request): string {
  return validated(groupParamsSchema, req.params).groupId;
}

export async function list(req: Request, res: Response): Promise<void> {
  res.json(await groupService.listMyGroups(getAuthenticatedUser(req)));
}

export async function create(req: Request, res: Response): Promise<void> {
  const input = validated(createGroupSchema, req.body);
  res.status(201).json(await groupService.createGroup(getAuthenticatedUser(req), input));
}

export async function getOne(req: Request, res: Response): Promise<void> {
  res.json(await groupService.getGroup(getAuthenticatedUser(req), getGroupId(req)));
}

export async function update(req: Request, res: Response): Promise<void> {
  const changes = validated(updateGroupSchema, req.body);
  res.json(await groupService.updateGroup(getAuthenticatedUser(req), getGroupId(req), changes));
}

export async function remove(req: Request, res: Response): Promise<void> {
  await groupService.deleteGroup(getAuthenticatedUser(req), getGroupId(req));
  res.status(204).end();
}

export async function addMember(req: Request, res: Response): Promise<void> {
  const { userId } = validated(addMemberSchema, req.body);
  res
    .status(201)
    .json(await groupService.addMember(getAuthenticatedUser(req), getGroupId(req), userId));
}

export async function removeMember(req: Request, res: Response): Promise<void> {
  const { groupId, userId } = validated(groupMemberParamsSchema, req.params);
  await groupService.removeMember(getAuthenticatedUser(req), groupId, userId);
  res.status(204).end();
}

export async function listSheets(req: Request, res: Response): Promise<void> {
  const query = validated(listGroupSheetsQuerySchema, req.query);
  res.json(await groupService.listGroupSheets(getAuthenticatedUser(req), getGroupId(req), query));
}
