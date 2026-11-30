import type { z } from 'zod';

import {
  type Group,
  GROUP_MAX_MEMBERS,
  type Paginated,
  type SharedSheet,
} from '@studyshare/shared';

import { AppError } from '../../core/errors.js';
import { emit } from '../../core/events.js';
import { areFriends } from '../friends/friend.service.js';
import { revokeGroupShares, revokeMemberGroupShares } from '../shares/share-access.js';
import { listGroupSheets as listSheetsSharedWithGroup } from '../sheets/sheet-search.service.js';
import { toPublicUser } from '../users/user.mapper.js';
import type { UserDocument } from '../users/user.model.js';
import { findUsersByIds } from '../users/user.service.js';
import { type GroupDocument, GroupModel } from './group.model.js';
import type { createGroupSchema, updateGroupSchema } from './group.schemas.js';

type CreateGroupInput = z.output<typeof createGroupSchema>;
type UpdateGroupInput = z.output<typeof updateGroupSchema>;

const groupNotFound = () => new AppError(404, 'GROUP_NOT_FOUND', 'Groupe introuvable.');
const ownerOnly = () =>
  new AppError(403, 'FORBIDDEN', 'Seul le créateur du groupe peut faire cette action.');

function isMember(group: GroupDocument, userId: string): boolean {
  return group.members.some((member) => member.toString() === userId);
}

function isOwner(group: GroupDocument, userId: string): boolean {
  return group.owner.toString() === userId;
}

/** Groupes pour l'API, avec le créateur et les membres (une seule requête pour tous). */
async function toGroups(groups: GroupDocument[]): Promise<Group[]> {
  const users = await findUsersByIds(
    groups.flatMap((group) => [group.owner, ...group.members].map((id) => id.toString())),
  );
  return groups.flatMap((group) => {
    const owner = users.get(group.owner.toString());
    if (!owner) return [];
    return [
      {
        id: group.id,
        name: group.name,
        description: group.description ?? null,
        owner: toPublicUser(owner),
        members: group.members.flatMap((id) => {
          const member = users.get(id.toString());
          return member ? [toPublicUser(member)] : [];
        }),
        createdAt: group.createdAt.toISOString(),
      },
    ];
  });
}

async function toGroup(group: GroupDocument): Promise<Group> {
  const [result] = await toGroups([group]);
  if (!result) throw groupNotFound();
  return result;
}

/** Le groupe, si j'en suis membre ; sinon 404, sans révéler qu'il existe. */
async function findMemberGroup(me: UserDocument, groupId: string): Promise<GroupDocument> {
  const group = await GroupModel.findById(groupId);
  if (!group || !isMember(group, me.id)) {
    throw groupNotFound();
  }
  return group;
}

/** Le groupe, si j'en suis le créateur (404 si je n'en suis pas membre, 403 sinon). */
async function findOwnedGroup(me: UserDocument, groupId: string): Promise<GroupDocument> {
  const group = await findMemberGroup(me, groupId);
  if (!isOwner(group, me.id)) {
    throw ownerOnly();
  }
  return group;
}

/** Les groupes dont je suis membre, par nom. */
export async function listMyGroups(me: UserDocument): Promise<Group[]> {
  const groups = await GroupModel.find({ members: me._id }).sort({ name: 1, _id: 1 });
  return toGroups(groups);
}

/** Crée un groupe : j'en suis le créateur et le premier membre. */
export async function createGroup(me: UserDocument, input: CreateGroupInput): Promise<Group> {
  const group = await GroupModel.create({ ...input, owner: me._id, members: [me._id] });
  return toGroup(group);
}

export async function getGroup(me: UserDocument, groupId: string): Promise<Group> {
  return toGroup(await findMemberGroup(me, groupId));
}

export async function updateGroup(
  me: UserDocument,
  groupId: string,
  changes: UpdateGroupInput,
): Promise<Group> {
  const group = await findOwnedGroup(me, groupId);
  group.set(changes);
  await group.save();
  return toGroup(group);
}

/** Supprime le groupe et arrête tous les partages faits avec lui. */
export async function deleteGroup(me: UserDocument, groupId: string): Promise<void> {
  const group = await findOwnedGroup(me, groupId);
  await group.deleteOne();
  await revokeGroupShares(group.id);
  await emit('group.deleted', { groupId: group.id });
}

/** Ajoute un de mes amis au groupe (créateur seulement). */
export async function addMember(me: UserDocument, groupId: string, userId: string): Promise<Group> {
  const group = await findOwnedGroup(me, groupId);
  if (isMember(group, userId)) {
    throw new AppError(409, 'ALREADY_MEMBER', 'Cette personne fait déjà partie du groupe.');
  }
  if (!(await areFriends(me.id, userId))) {
    throw new AppError(400, 'NOT_A_FRIEND', 'Vous ne pouvez ajouter que vos amis.');
  }
  if (group.members.length >= GROUP_MAX_MEMBERS) {
    throw new AppError(
      409,
      'GROUP_FULL',
      `Un groupe compte ${GROUP_MAX_MEMBERS} membres au maximum.`,
    );
  }
  // $addToSet : même deux ajouts simultanés ne créent pas de doublon.
  const updated = await GroupModel.findByIdAndUpdate(
    group._id,
    { $addToSet: { members: userId } },
    { returnDocument: 'after' },
  );
  if (!updated) throw groupNotFound();
  await emit('group.member_added', { actorId: me.id, targetUserId: userId, groupId: group.id });
  return toGroup(updated);
}

/**
 * Retire un membre : le créateur retire qui il veut (sauf lui-même), un membre peut partir.
 * Les partages que ce membre avait faits vers le groupe sont arrêtés.
 */
export async function removeMember(
  me: UserDocument,
  groupId: string,
  userId: string,
): Promise<void> {
  const group = await findMemberGroup(me, groupId);
  if (isOwner(group, userId)) {
    throw new AppError(
      409,
      'OWNER_CANNOT_LEAVE',
      'Le créateur ne peut pas quitter son groupe : il peut le supprimer.',
    );
  }
  if (userId !== me.id && !isOwner(group, me.id)) {
    throw ownerOnly();
  }
  if (!isMember(group, userId)) {
    throw new AppError(404, 'MEMBER_NOT_FOUND', 'Cette personne ne fait pas partie du groupe.');
  }
  await GroupModel.updateOne({ _id: group._id }, { $pull: { members: userId } });
  await revokeMemberGroupShares(group.id, userId);
}

/** Fiches publiées partagées avec le groupe (membres seulement). */
export async function listGroupSheets(
  me: UserDocument,
  groupId: string,
  query: { page: number; limit: number },
): Promise<Paginated<SharedSheet>> {
  const group = await findMemberGroup(me, groupId);
  return listSheetsSharedWithGroup(group.id, query);
}
