// Partages d'une fiche par son propriétaire : lister, partager, arrêter.
import mongoose from 'mongoose';
import type { z } from 'zod';

import type { Share } from '@studyshare/shared';

import { AppError, isDuplicateKeyError } from '../../core/errors.js';
import { areFriends } from '../friends/friend.service.js';
import { GroupModel } from '../groups/group.model.js';
import { findEditableSheet } from '../sheets/sheet.service.js';
import { toPublicUser } from '../users/user.mapper.js';
import type { UserDocument } from '../users/user.model.js';
import { findUsersByIds } from '../users/user.service.js';
import { type ShareDocument, ShareModel } from './share.model.js';
import type { createShareSchema } from './share.schemas.js';

type CreateShareInput = z.output<typeof createShareSchema>;

const alreadyShared = () =>
  new AppError(409, 'ALREADY_SHARED', 'Cette fiche est déjà partagée avec ce destinataire.');

/** Partages pour l'API, avec l'ami ou le groupe destinataire ; un destinataire disparu est ignoré. */
async function toShares(shares: ShareDocument[]): Promise<Share[]> {
  const userIds = shares.flatMap((share) =>
    share.targetUser ? [share.targetUser.toString()] : [],
  );
  const groupIds = shares.flatMap((share) => (share.targetGroup ? [share.targetGroup] : []));
  const [users, groups] = await Promise.all([
    findUsersByIds(userIds),
    // trusted() : opérateur voulu par le code, à ne pas neutraliser par sanitizeFilter (core/db.ts).
    GroupModel.find({ _id: mongoose.trusted({ $in: groupIds }) }),
  ]);
  const groupsById = new Map(groups.map((group) => [group.id, group]));

  return shares.flatMap((share): Share[] => {
    const createdAt = share.createdAt.toISOString();
    if (share.targetType === 'user') {
      const user = users.get(share.targetUser?.toString() ?? '');
      return user
        ? [{ id: share.id, targetType: 'user', target: toPublicUser(user), createdAt }]
        : [];
    }
    const group = groupsById.get(share.targetGroup?.toString() ?? '');
    return group
      ? [
          {
            id: share.id,
            targetType: 'group',
            target: { id: group.id, name: group.name },
            createdAt,
          },
        ]
      : [];
  });
}

/** Partages actifs de ma fiche, les plus récents d'abord. */
export async function listShares(me: UserDocument, sheetId: string): Promise<Share[]> {
  const sheet = await findEditableSheet(me, sheetId);
  const shares = await ShareModel.find({ sheet: sheet._id, revokedAt: null }).sort({
    createdAt: -1,
    _id: -1,
  });
  return toShares(shares);
}

/** Partage ma fiche avec un ami ou avec un groupe dont je suis membre. */
export async function createShare(
  me: UserDocument,
  sheetId: string,
  { targetType, targetId }: CreateShareInput,
): Promise<Share> {
  const sheet = await findEditableSheet(me, sheetId);

  if (targetType === 'user') {
    if (!(await areFriends(me.id, targetId))) {
      throw new AppError(400, 'NOT_A_FRIEND', 'Vous ne pouvez partager qu’avec vos amis.');
    }
  } else {
    const group = await GroupModel.findById(targetId);
    if (!group) {
      throw new AppError(404, 'GROUP_NOT_FOUND', 'Groupe introuvable.');
    }
    if (!group.members.some((member) => member.toString() === me.id)) {
      throw new AppError(403, 'NOT_GROUP_MEMBER', 'Vous ne faites pas partie de ce groupe.');
    }
  }

  const target = {
    sheet: sheet._id,
    targetType,
    targetUser: targetType === 'user' ? targetId : null,
    targetGroup: targetType === 'group' ? targetId : null,
  };
  if (await ShareModel.exists({ ...target, revokedAt: null })) {
    throw alreadyShared();
  }
  try {
    const share = await ShareModel.create({ ...target, sharedBy: me._id });
    const [result] = await toShares([share]);
    if (!result) throw alreadyShared();
    return result;
  } catch (error) {
    // Deux partages identiques simultanés : l'index unique partiel garde le premier.
    if (isDuplicateKeyError(error)) throw alreadyShared();
    throw error;
  }
}

/** Arrête un partage : l'accès est retiré immédiatement (le partage reste dans l'historique). */
export async function revokeShare(
  me: UserDocument,
  sheetId: string,
  shareId: string,
): Promise<void> {
  const sheet = await findEditableSheet(me, sheetId);
  const { matchedCount } = await ShareModel.updateOne(
    { _id: shareId, sheet: sheet._id, revokedAt: null },
    { revokedAt: new Date() },
  );
  if (matchedCount === 0) {
    throw new AppError(404, 'SHARE_NOT_FOUND', 'Partage introuvable.');
  }
}
