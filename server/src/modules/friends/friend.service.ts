import mongoose from 'mongoose';

import type {
  FriendRequest,
  FriendRequestAction,
  FriendRequestDirection,
  FriendRequestResponse,
  FriendshipStatus,
  PublicUser,
  UserRelation,
} from '@studyshare/shared';

import { AppError, isDuplicateKeyError } from '../../core/errors.js';
import { emit } from '../../core/events.js';
import { revokeSharesBetween } from '../shares/share-access.js';
import { toPublicUser } from '../users/user.mapper.js';
import type { UserDocument } from '../users/user.model.js';
import { findUserById, findUsersByIds } from '../users/user.service.js';
import { type FriendshipDocument, FriendshipModel, toPairKey } from './friendship.model.js';

const requestNotFound = () =>
  new AppError(404, 'REQUEST_NOT_FOUND', 'Invitation introuvable ou déjà traitée.');

function toResponse(friendship: FriendshipDocument): FriendRequestResponse {
  return { id: friendship.id, status: friendship.status as FriendshipStatus };
}

/** L'autre personne d'une amitié, vue depuis `userId`. */
function otherUserId(friendship: FriendshipDocument, userId: string): string {
  const requester = friendship.requester.toString();
  return requester === userId ? friendship.recipient.toString() : requester;
}

/**
 * Invite un utilisateur. Si celui-ci m'avait déjà invité, l'amitié est acceptée directement.
 * Une invitation refusée peut être renvoyée : le même document est réutilisé.
 */
export async function sendFriendRequest(
  me: UserDocument,
  userId: string,
  isRetry = false,
): Promise<FriendRequestResponse> {
  if (userId === me.id) {
    throw new AppError(400, 'CANNOT_FRIEND_SELF', 'Vous ne pouvez pas vous inviter vous-même.');
  }
  if (!(await findUserById(userId))) {
    throw new AppError(404, 'USER_NOT_FOUND', 'Utilisateur introuvable.');
  }

  const pairKey = toPairKey(me.id, userId);
  const existing = await FriendshipModel.findOne({ pairKey });

  if (existing?.status === 'accepted') {
    throw new AppError(409, 'ALREADY_FRIENDS', 'Vous êtes déjà amis.');
  }
  if (existing?.status === 'pending') {
    if (existing.requester.toString() === me.id) {
      throw new AppError(409, 'REQUEST_PENDING', 'Une invitation est déjà en attente.');
    }
    // Invitation croisée : l'autre m'avait invité, nous devenons amis.
    existing.status = 'accepted';
    existing.respondedAt = new Date();
    await existing.save();
    await emit('friendship.accepted', { actorId: me.id, targetUserId: userId });
    return toResponse(existing);
  }
  if (existing) {
    // Invitation refusée auparavant : on la renvoie, dans mon sens.
    existing.set({ requester: me._id, recipient: userId, status: 'pending', respondedAt: null });
    await existing.save();
    return toResponse(existing);
  }

  try {
    const created = await FriendshipModel.create({
      requester: me._id,
      recipient: userId,
      pairKey,
    });
    return toResponse(created);
  } catch (error) {
    // Deux invitations simultanées entre les mêmes personnes : on rejoue avec le lien créé.
    if (isDuplicateKeyError(error) && !isRetry) {
      return sendFriendRequest(me, userId, true);
    }
    throw error;
  }
}

/** Identifiants de mes amis. */
export async function listFriendIds(me: UserDocument): Promise<string[]> {
  const friendships = await FriendshipModel.find({
    status: 'accepted',
    $or: [{ requester: me._id }, { recipient: me._id }],
  });
  return friendships.map((friendship) => otherUserId(friendship, me.id));
}

/** Mes amis, triés par nom. */
export async function listFriends(me: UserDocument): Promise<PublicUser[]> {
  const users = await findUsersByIds(await listFriendIds(me));
  return [...users.values()].sort((a, b) => a.username.localeCompare(b.username)).map(toPublicUser);
}

/** Retire un ami (dans les deux sens) et arrête les partages directs entre nous deux. */
export async function removeFriend(me: UserDocument, userId: string): Promise<void> {
  const { deletedCount } = await FriendshipModel.deleteOne({
    pairKey: toPairKey(me.id, userId),
    status: 'accepted',
  });
  if (deletedCount === 0) {
    throw new AppError(404, 'NOT_FRIENDS', 'Cet utilisateur ne fait pas partie de vos amis.');
  }
  await revokeSharesBetween(me.id, userId);
  await emit('friendship.removed', { userId: me.id, otherUserId: userId });
}

/** Sommes-nous amis ? */
export async function areFriends(userId: string, otherUserId: string): Promise<boolean> {
  if (userId === otherUserId) return false;
  const friendship = await FriendshipModel.exists({
    pairKey: toPairKey(userId, otherUserId),
    status: 'accepted',
  });
  return friendship !== null;
}

/** Invitations en attente que j'ai reçues ou envoyées, les plus récentes d'abord. */
export async function listFriendRequests(
  me: UserDocument,
  direction: FriendRequestDirection,
): Promise<FriendRequest[]> {
  const side = direction === 'received' ? 'recipient' : 'requester';
  const requests = await FriendshipModel.find({ [side]: me._id, status: 'pending' as const }).sort({
    createdAt: -1,
    _id: -1,
  });
  const users = await findUsersByIds(requests.map((request) => otherUserId(request, me.id)));
  return requests.flatMap((request) => {
    const user = users.get(otherUserId(request, me.id));
    return user
      ? [{ id: request.id, user: toPublicUser(user), createdAt: request.createdAt.toISOString() }]
      : [];
  });
}

/** Accepte ou refuse une invitation reçue. */
export async function respondToFriendRequest(
  me: UserDocument,
  requestId: string,
  action: FriendRequestAction,
): Promise<FriendRequestResponse> {
  const request = await FriendshipModel.findOneAndUpdate(
    { _id: requestId, recipient: me._id, status: 'pending' },
    { status: action === 'accept' ? 'accepted' : 'declined', respondedAt: new Date() },
    { returnDocument: 'after' },
  );
  if (!request) {
    throw requestNotFound();
  }
  if (action === 'accept') {
    await emit('friendship.accepted', {
      actorId: me.id,
      targetUserId: request.requester.toString(),
    });
  }
  return toResponse(request);
}

/** Annule une invitation que j'ai envoyée et qui attend encore une réponse. */
export async function cancelFriendRequest(me: UserDocument, requestId: string): Promise<void> {
  const { deletedCount } = await FriendshipModel.deleteOne({
    _id: requestId,
    requester: me._id,
    status: 'pending',
  });
  if (deletedCount === 0) {
    throw requestNotFound();
  }
}

/** Mon lien avec chacun de ces utilisateurs (en une seule requête). */
export async function getRelations(
  me: UserDocument,
  userIds: string[],
): Promise<Map<string, UserRelation>> {
  const relations = new Map<string, UserRelation>(
    userIds.map((id) => [id, id === me.id ? 'self' : 'none']),
  );
  const others = userIds.filter((id) => id !== me.id);
  if (others.length === 0) {
    return relations;
  }
  const friendships = await FriendshipModel.find({
    // trusted() : opérateur voulu par le code, à ne pas neutraliser par sanitizeFilter (core/db.ts).
    pairKey: mongoose.trusted({ $in: others.map((id) => toPairKey(me.id, id)) }),
    status: mongoose.trusted({ $in: ['pending', 'accepted'] }),
  });
  for (const friendship of friendships) {
    const other = otherUserId(friendship, me.id);
    if (friendship.status === 'accepted') {
      relations.set(other, 'friend');
    } else {
      const sentByMe = friendship.requester.toString() === me.id;
      relations.set(other, sentByMe ? 'request_sent' : 'request_received');
    }
  }
  return relations;
}
