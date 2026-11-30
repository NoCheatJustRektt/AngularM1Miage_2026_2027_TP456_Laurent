// Listes de fiches à découvrir : fiches récentes, recherche, fiches d'un utilisateur,
// « partagées avec moi » et fiches d'un groupe.
// La recherche et les fiches d'un utilisateur passent par buildVisibleSheetsFilter (sheet.policy.ts) ;
// les listes de partages ne contiennent que des fiches publiées avec un partage actif (même règle).
import mongoose, { type SortOrder, type Types } from 'mongoose';
import type { z } from 'zod';

import type {
  AcceptedMimeType,
  FileTypeFilter,
  Paginated,
  SharedSheet,
  SheetSort,
  SheetSummary,
} from '@studyshare/shared';

import { GroupModel } from '../groups/group.model.js';
import {
  findSharedSheetIds,
  listSharedSheetRefs,
  type SharedSheetRef,
} from '../shares/share-access.js';
import { toPublicUser } from '../users/user.mapper.js';
import type { UserDocument } from '../users/user.model.js';
import { findUsersByIds } from '../users/user.service.js';
import { toSheetSummary } from './sheet.mapper.js';
import { type SheetDocument, SheetModel } from './sheet.model.js';
import { buildVisibleSheetsFilter } from './sheet.policy.js';
import type { searchSheetsQuerySchema } from './sheet.schemas.js';

type SearchSheetsQuery = z.output<typeof searchSheetsQuerySchema>;

const FILE_TYPE_MIME_TYPES: Record<FileTypeFilter, AcceptedMimeType[]> = {
  pdf: ['application/pdf'],
  image: ['image/png', 'image/jpeg'],
};

// Le dernier critère (_id) départage les égalités : l'ordre reste stable d'une page à l'autre.
const SORTS: Record<Exclude<SheetSort, 'relevance'>, Record<string, SortOrder>> = {
  recent: { publishedAt: -1, _id: -1 },
  downloads: { downloadsCount: -1, publishedAt: -1, _id: -1 },
};

/** Résumés des fiches, avec leur auteur ; une fiche dont l'auteur n'existe plus est ignorée. */
async function toSummaries(sheets: SheetDocument[]): Promise<SheetSummary[]> {
  const owners = await findUsersByIds(sheets.map((sheet) => sheet.owner.toString()));
  return sheets.flatMap((sheet) => {
    const owner = owners.get(sheet.owner.toString());
    return owner ? [toSheetSummary(sheet, owner)] : [];
  });
}

/** Résumés de ces fiches, par identifiant (utilisé par le fil d'activité). */
export async function summarizeSheets(
  sheetIds: (Types.ObjectId | string)[],
): Promise<Map<string, SheetSummary>> {
  if (sheetIds.length === 0) return new Map();
  // trusted() : opérateur voulu par le code, à ne pas neutraliser par sanitizeFilter (core/db.ts).
  const sheets = await SheetModel.find({ _id: mongoose.trusted({ $in: sheetIds }) });
  return new Map((await toSummaries(sheets)).map((summary) => [summary.id, summary]));
}

/** Les dernières fiches publiques publiées sur la plateforme. */
export async function listRecentSheets(limit: number): Promise<SheetSummary[]> {
  const sheets = await SheetModel.find({ status: 'published', visibility: 'public' })
    .sort(SORTS.recent)
    .limit(limit);
  return toSummaries(sheets);
}

/** Nombre de fiches publiques publiées d'un utilisateur (affiché sur son profil). */
export function countPublicSheets(ownerId: string): Promise<number> {
  return SheetModel.countDocuments({ owner: ownerId, status: 'published', visibility: 'public' });
}

/** Les fiches d'un utilisateur que je peux voir (profil d'un autre ou le mien), les plus récentes d'abord. */
export async function listUserSheets(
  viewer: UserDocument,
  ownerId: string,
  { page, limit }: { page: number; limit: number },
): Promise<Paginated<SheetSummary>> {
  const sharedSheetIds = await findSharedSheetIds(viewer.id);
  const filter = { ...buildVisibleSheetsFilter(viewer, { sharedSheetIds }), owner: ownerId };
  const [sheets, total] = await Promise.all([
    SheetModel.find(filter)
      .sort(SORTS.recent)
      .skip((page - 1) * limit)
      .limit(limit),
    SheetModel.countDocuments(filter),
  ]);
  return { items: await toSummaries(sheets), page, limit, total };
}

/**
 * Recherche parmi les fiches visibles : mots-clés (titre, mots-clés, description, en français),
 * filtres, tri et pagination.
 */
export async function searchSheets(
  user: UserDocument,
  { q, subject, level, fileType, sort, page, limit }: SearchSheetsQuery,
): Promise<Paginated<SheetSummary>> {
  const filter: Record<string, unknown> = {
    ...buildVisibleSheetsFilter(user, { sharedSheetIds: await findSharedSheetIds(user.id) }),
    ...(subject ? { subject } : {}),
    ...(level ? { level } : {}),
    // trusted() : opérateurs voulus par le code, à ne pas neutraliser par sanitizeFilter
    // (core/db.ts). Les mots-clés restent une simple chaîne dans $search.
    ...(fileType
      ? { 'files.mimeType': mongoose.trusted({ $in: FILE_TYPE_MIME_TYPES[fileType] }) }
      : {}),
    ...(q ? { $text: mongoose.trusted({ $search: q }) } : {}),
  };

  // Sans mots-clés, la pertinence n'a pas de sens : on trie par date.
  const effectiveSort = sort ?? (q ? 'relevance' : 'recent');
  const query = SheetModel.find(filter);
  if (effectiveSort === 'relevance' && q) {
    query
      .select({ score: { $meta: 'textScore' } })
      .sort({ score: { $meta: 'textScore' }, _id: -1 });
  } else {
    query.sort(SORTS[effectiveSort === 'relevance' ? 'recent' : effectiveSort]);
  }

  const [sheets, total] = await Promise.all([
    query.skip((page - 1) * limit).limit(limit),
    SheetModel.countDocuments(filter),
  ]);
  return { items: await toSummaries(sheets), page, limit, total };
}

/** Transforme des références de partage en fiches partagées : fiche, qui l'a partagée, par où. */
async function toSharedSheets(refs: SharedSheetRef[]): Promise<SharedSheet[]> {
  const sheetIds = refs.map((ref) => ref.sheetId);
  const groupIds = refs.flatMap((ref) => (ref.targetGroup ? [ref.targetGroup] : []));
  const [sheets, sharers, groups] = await Promise.all([
    // trusted() : opérateurs voulus par le code, à ne pas neutraliser par sanitizeFilter (core/db.ts).
    SheetModel.find({ _id: mongoose.trusted({ $in: sheetIds }) }),
    findUsersByIds(refs.map((ref) => ref.sharedBy.toString())),
    GroupModel.find({ _id: mongoose.trusted({ $in: groupIds }) }),
  ]);
  const summaries = new Map((await toSummaries(sheets)).map((summary) => [summary.id, summary]));
  const groupNames = new Map(groups.map((group) => [group.id, group.name]));

  return refs.flatMap((ref) => {
    const summary = summaries.get(ref.sheetId.toString());
    const sharer = sharers.get(ref.sharedBy.toString());
    if (!summary || !sharer) return [];
    const groupId = ref.targetGroup?.toString();
    return [
      {
        ...summary,
        sharedBy: toPublicUser(sharer),
        sharedVia: groupId ? { id: groupId, name: groupNames.get(groupId) ?? '' } : 'direct',
        sharedAt: ref.sharedAt.toISOString(),
      },
    ];
  });
}

/** Fiches publiées partagées avec moi (directement ou par un de mes groupes), hors les miennes. */
export async function listSharedWithMe(
  user: UserDocument,
  { page, limit }: { page: number; limit: number },
): Promise<Paginated<SharedSheet>> {
  const { refs, total } = await listSharedSheetRefs({ userId: user.id, page, limit });
  return { items: await toSharedSheets(refs), page, limit, total };
}

/** Fiches publiées partagées avec un groupe (l'appelant vérifie que je suis membre). */
export async function listGroupSheets(
  groupId: string,
  { page, limit }: { page: number; limit: number },
): Promise<Paginated<SharedSheet>> {
  const { refs, total } = await listSharedSheetRefs({ groupId, page, limit });
  return { items: await toSharedSheets(refs), page, limit, total };
}
