// Listes de fiches à découvrir : fiches récentes et recherche (« partagées avec moi » : étape 5).
// Toute liste passe par buildVisibleSheetsFilter (sheet.policy.ts).
import mongoose, { type SortOrder } from 'mongoose';
import type { z } from 'zod';

import type {
  AcceptedMimeType,
  FileTypeFilter,
  Paginated,
  SheetSort,
  SheetSummary,
} from '@studyshare/shared';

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
  const filter = { ...buildVisibleSheetsFilter(viewer), owner: ownerId };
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
    ...buildVisibleSheetsFilter(user),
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
