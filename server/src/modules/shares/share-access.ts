// Partages vus du côté de l'accès : qui a accès à quoi, et arrêts automatiques (cascades).
// Ce fichier n'importe aucun service : les fiches, les amis et les groupes l'utilisent
// sans créer d'import circulaire (les opérations du propriétaire sont dans share.service.ts).
import mongoose, { Types } from 'mongoose';

import { GroupModel } from '../groups/group.model.js';
import { SheetModel } from '../sheets/sheet.model.js';
import { ShareModel } from './share.model.js';

const toObjectId = (id: string | Types.ObjectId) =>
  typeof id === 'string' ? new Types.ObjectId(id) : id;

/** Identifiants des groupes dont l'utilisateur est membre. */
export async function findMyGroupIds(userId: string): Promise<Types.ObjectId[]> {
  return GroupModel.find({ members: userId }).distinct('_id');
}

/** Filtre des partages actifs vers l'utilisateur, directement ou par un de ses groupes. */
function activeSharesTo(userId: string, groupIds: Types.ObjectId[]) {
  return {
    revokedAt: null,
    $or: [
      { targetUser: toObjectId(userId) },
      // trusted() : opérateur voulu par le code, à ne pas neutraliser par sanitizeFilter (core/db.ts).
      { targetGroup: mongoose.trusted({ $in: groupIds }) },
    ],
  };
}

/** Un partage actif donne-t-il accès à cette fiche à l'utilisateur ? */
export async function hasActiveShare(userId: string, sheetId: string): Promise<boolean> {
  const groupIds = await findMyGroupIds(userId);
  const share = await ShareModel.exists({ sheet: sheetId, ...activeSharesTo(userId, groupIds) });
  return share !== null;
}

/** Fiches partagées (activement) avec l'utilisateur ou un de ses groupes. */
export async function findSharedSheetIds(userId: string): Promise<Types.ObjectId[]> {
  const groupIds = await findMyGroupIds(userId);
  return ShareModel.distinct('sheet', activeSharesTo(userId, groupIds));
}

export interface SharedSheetRef {
  sheetId: Types.ObjectId;
  sharedBy: Types.ObjectId;
  targetGroup: Types.ObjectId | null;
  sharedAt: Date;
}

interface SharedSheetRefsQuery {
  /** Partages vers cet utilisateur (et ses groupes)… */
  userId?: string;
  /** … ou vers ce groupe seulement. */
  groupId?: string;
  page: number;
  limit: number;
}

/**
 * Fiches publiées partagées avec un utilisateur (hors les siennes) ou avec un groupe,
 * une seule fois chacune (le partage le plus récent), les plus récemment partagées d'abord.
 */
export async function listSharedSheetRefs({
  userId,
  groupId,
  page,
  limit,
}: SharedSheetRefsQuery): Promise<{ refs: SharedSheetRef[]; total: number }> {
  const match = groupId
    ? { revokedAt: null, targetGroup: toObjectId(groupId) }
    : activeSharesTo(userId ?? '', await findMyGroupIds(userId ?? ''));
  const sheetConditions: Record<string, unknown> = { 'sheet.status': 'published' };
  if (userId) {
    // Mes propres fiches partagées avec un de mes groupes ne sont pas « partagées avec moi ».
    sheetConditions['sheet.owner'] = { $ne: toObjectId(userId) };
  }

  // Les pipelines d'agrégation ne passent pas par sanitizeFilter : les identifiants sont
  // convertis à la main et aucune valeur venue de la requête n'y entre telle quelle.
  const [result] = await ShareModel.aggregate<{
    items: {
      _id: Types.ObjectId;
      share: { sharedBy: Types.ObjectId; targetGroup: Types.ObjectId | null; createdAt: Date };
    }[];
    total: { count: number }[];
  }>([
    { $match: match },
    { $sort: { createdAt: -1, _id: -1 } },
    { $group: { _id: '$sheet', share: { $first: '$$ROOT' } } },
    {
      $lookup: {
        from: SheetModel.collection.collectionName,
        localField: '_id',
        foreignField: '_id',
        as: 'sheet',
      },
    },
    { $unwind: '$sheet' },
    { $match: sheetConditions },
    { $sort: { 'share.createdAt': -1, _id: -1 } },
    {
      $facet: {
        items: [{ $skip: (page - 1) * limit }, { $limit: limit }, { $project: { share: 1 } }],
        total: [{ $count: 'count' }],
      },
    },
  ]);

  return {
    refs: (result?.items ?? []).map(({ _id, share }) => ({
      sheetId: _id,
      sharedBy: share.sharedBy,
      targetGroup: share.targetGroup,
      sharedAt: share.createdAt,
    })),
    total: result?.total[0]?.count ?? 0,
  };
}

const now = () => ({ revokedAt: new Date() });

/** Retrait d'un ami : arrête les partages directs entre les deux, dans les deux sens. */
export async function revokeSharesBetween(userId: string, otherUserId: string): Promise<void> {
  await ShareModel.updateMany(
    {
      targetType: 'user',
      revokedAt: null,
      $or: [
        { sharedBy: toObjectId(userId), targetUser: toObjectId(otherUserId) },
        { sharedBy: toObjectId(otherUserId), targetUser: toObjectId(userId) },
      ],
    },
    now(),
  );
}

/** Suppression d'un groupe : arrête tous les partages vers lui. */
export async function revokeGroupShares(groupId: string): Promise<void> {
  await ShareModel.updateMany({ targetGroup: groupId, revokedAt: null }, now());
}

/** Départ d'un membre : arrête les partages qu'il avait faits vers ce groupe. */
export async function revokeMemberGroupShares(groupId: string, userId: string): Promise<void> {
  await ShareModel.updateMany({ targetGroup: groupId, sharedBy: userId, revokedAt: null }, now());
}

/** Suppression d'une fiche : ses partages disparaissent avec elle. */
export async function deleteSheetShares(sheetId: string): Promise<void> {
  await ShareModel.deleteMany({ sheet: sheetId });
}
