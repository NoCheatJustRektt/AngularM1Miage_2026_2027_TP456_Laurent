import { randomUUID } from 'node:crypto';

import mongoose from 'mongoose';
import type { z } from 'zod';

import {
  type AcceptedMimeType,
  DOWNLOAD_LINK_TTL_SECONDS,
  type DownloadLinkResponse,
  MAX_FILES_PER_SHEET,
  type MySheetsResponse,
  type Sheet,
  SHEET_STATUSES,
  type SheetStatus,
} from '@studyshare/shared';

import { AppError } from '../../core/errors.js';
import { emit } from '../../core/events.js';
import { logger } from '../../core/logger.js';
import type { UploadedFile } from '../../core/middlewares/upload.middleware.js';
import { getStorage } from '../../storage/index.js';
import { deleteSheetShares, hasActiveShare } from '../shares/share-access.js';
import type { UserDocument } from '../users/user.model.js';
import { findUserById, releaseStorage, reserveStorage } from '../users/user.service.js';
import { toSheet, toSheetSummary } from './sheet.mapper.js';
import { type SheetDocument, SheetModel } from './sheet.model.js';
import { canEditSheet, canViewSheet, isSheetLocked, isSheetOwner } from './sheet.policy.js';
import type {
  createSheetSchema,
  listMySheetsQuerySchema,
  updateSheetSchema,
} from './sheet.schemas.js';
import { assertTransition } from './sheet.state.js';

type CreateSheetInput = z.output<typeof createSheetSchema>;
type UpdateSheetInput = z.output<typeof updateSheetSchema>;
type ListMySheetsQuery = z.output<typeof listMySheetsQuerySchema>;

interface StoredFileData {
  storageKey: string;
  originalName: string;
  mimeType: AcceptedMimeType;
  size: number;
}

const FILE_EXTENSIONS: Record<AcceptedMimeType, string> = {
  'application/pdf': 'pdf',
  'image/png': 'png',
  'image/jpeg': 'jpg',
};

const sheetNotFound = () => new AppError(404, 'SHEET_NOT_FOUND', 'Fiche introuvable.');
const fileNotFound = () => new AppError(404, 'FILE_NOT_FOUND', 'Fichier introuvable.');
const sheetLocked = () =>
  new AppError(409, 'SHEET_LOCKED', 'Cette fiche est en cours de vérification par un modérateur.');

function totalSize(files: { size: number }[]): number {
  return files.reduce((sum, file) => sum + file.size, 0);
}

/** Supprime des fichiers du stockage et libère le quota ; ne lève jamais d'erreur. */
async function discardFiles(ownerId: string, keys: string[], bytes: number): Promise<void> {
  const results = await Promise.allSettled([
    getStorage().delete(keys),
    releaseStorage(ownerId, bytes),
  ]);
  for (const result of results) {
    if (result.status === 'rejected') {
      logger.error('Nettoyage des fichiers incomplet', result.reason);
    }
  }
}

/**
 * Réserve le quota puis envoie les fichiers au stockage sous un nom aléatoire
 * (users/{userId}/{uuid}.{ext}). En cas d'échec, tout ce qui a été fait est annulé.
 */
async function storeFiles(owner: UserDocument, files: UploadedFile[]): Promise<StoredFileData[]> {
  const bytes = totalSize(files);
  await reserveStorage(owner.id, bytes);

  const stored: StoredFileData[] = [];
  try {
    for (const file of files) {
      const storageKey = `users/${owner.id}/${randomUUID()}.${FILE_EXTENSIONS[file.mimeType]}`;
      await getStorage().upload(storageKey, file.buffer, file.mimeType);
      stored.push({
        storageKey,
        originalName: file.originalName,
        mimeType: file.mimeType,
        size: file.size,
      });
    }
    return stored;
  } catch (error) {
    await discardFiles(
      owner.id,
      stored.map((file) => file.storageKey),
      bytes,
    );
    throw error;
  }
}

async function toSheetResponse(sheet: SheetDocument, currentUser: UserDocument): Promise<Sheet> {
  const owner = isSheetOwner(currentUser, sheet)
    ? currentUser
    : await findUserById(sheet.owner.toString());
  if (!owner) {
    throw sheetNotFound();
  }
  return toSheet(sheet, owner);
}

/** La fiche, si l'utilisateur a le droit de la voir ; sinon 404, sans révéler qu'elle existe. */
export async function findVisibleSheet(
  user: UserDocument,
  sheetId: string,
): Promise<SheetDocument> {
  const sheet = await SheetModel.findById(sheetId);
  if (!sheet) {
    throw sheetNotFound();
  }
  // On ne cherche un partage que s'il peut changer la réponse (fiche publiée privée d'un autre).
  const needsShare =
    !canViewSheet(user, sheet) && canViewSheet(user, sheet, { hasActiveShare: true });
  const visible = needsShare ? await hasActiveShare(user.id, sheet.id) : canViewSheet(user, sheet);
  if (!visible) {
    throw sheetNotFound();
  }
  return sheet;
}

/** La fiche, si l'utilisateur en est le propriétaire (404 si invisible, 403 si visible). */
export async function findEditableSheet(
  user: UserDocument,
  sheetId: string,
): Promise<SheetDocument> {
  const sheet = await findVisibleSheet(user, sheetId);
  if (!canEditSheet(user, sheet)) {
    throw new AppError(403, 'FORBIDDEN', 'Seul le propriétaire peut modifier cette fiche.');
  }
  return sheet;
}

/** Crée une fiche à l'état brouillon avec ses fichiers (1 à 5). */
export async function createSheet(
  owner: UserDocument,
  input: CreateSheetInput,
  files: UploadedFile[],
): Promise<Sheet> {
  if (files.length === 0) {
    throw new AppError(400, 'NO_FILE', 'Ajoutez au moins un fichier.');
  }
  const stored = await storeFiles(owner, files);
  try {
    const sheet = await SheetModel.create({ ...input, owner: owner._id, files: stored });
    return toSheet(sheet, owner);
  } catch (error) {
    // L'enregistrement a échoué : aucun fichier ne doit rester orphelin dans le stockage.
    await discardFiles(
      owner.id,
      stored.map((file) => file.storageKey),
      totalSize(stored),
    );
    throw error;
  }
}

export async function getSheet(user: UserDocument, sheetId: string): Promise<Sheet> {
  return toSheetResponse(await findVisibleSheet(user, sheetId), user);
}

/** Mes fiches, les plus récemment modifiées d'abord, avec le nombre de fiches par état. */
export async function listMySheets(
  user: UserDocument,
  { status, page, limit }: ListMySheetsQuery,
): Promise<MySheetsResponse> {
  const filter = {
    owner: user._id,
    ...(status ? { status: mongoose.trusted({ $in: status }) } : {}),
  };
  const [sheets, total, countsByStatus] = await Promise.all([
    SheetModel.find(filter)
      .sort({ updatedAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    SheetModel.countDocuments(filter),
    SheetModel.aggregate<{ _id: SheetStatus; count: number }>([
      { $match: { owner: user._id } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
  ]);

  const counts = Object.fromEntries(SHEET_STATUSES.map((value) => [value, 0])) as Record<
    SheetStatus,
    number
  >;
  for (const { _id, count } of countsByStatus) {
    counts[_id] = count;
  }
  return {
    items: sheets.map((sheet) => toSheetSummary(sheet, user)),
    page,
    limit,
    total,
    counts,
  };
}

/** Modifie les informations d'une fiche (pas ses fichiers ni son état). */
export async function updateSheet(
  user: UserDocument,
  sheetId: string,
  changes: UpdateSheetInput,
): Promise<Sheet> {
  const sheet = await findEditableSheet(user, sheetId);
  if (isSheetLocked(sheet)) {
    throw sheetLocked();
  }
  for (const [field, value] of Object.entries(changes)) {
    if (value !== undefined) {
      sheet.set(field, value);
    }
  }
  await sheet.save();
  return toSheet(sheet, user);
}

/** Change l'état selon les transitions autorisées au propriétaire (sheet.state.ts). */
export async function changeSheetStatus(
  user: UserDocument,
  sheetId: string,
  status: SheetStatus,
): Promise<Sheet> {
  const sheet = await findEditableSheet(user, sheetId);
  assertTransition(
    { status: sheet.status as SheetStatus, archivedByModerator: sheet.archivedByModerator },
    status,
    'owner',
  );
  sheet.status = status;
  if (status === 'published') {
    sheet.publishedAt = new Date();
  }
  await sheet.save();
  if (status === 'published') {
    await emit('sheet.published', { actorId: user.id, sheetId: sheet.id });
  }
  return toSheet(sheet, user);
}

/** Supprime la fiche, ses fichiers dans le stockage, et libère le quota. */
export async function deleteSheet(user: UserDocument, sheetId: string): Promise<void> {
  const sheet = await findEditableSheet(user, sheetId);
  await sheet.deleteOne();
  await deleteSheetShares(sheet.id);
  await emit('sheet.deleted', { sheetId: sheet.id });
  await discardFiles(
    user.id,
    sheet.files.map((file) => file.storageKey),
    totalSize(sheet.files),
  );
}

/** Ajoute des fichiers à une fiche existante (5 au total au maximum). */
export async function addSheetFiles(
  user: UserDocument,
  sheetId: string,
  files: UploadedFile[],
): Promise<Sheet> {
  const sheet = await findEditableSheet(user, sheetId);
  if (isSheetLocked(sheet)) {
    throw sheetLocked();
  }
  if (files.length === 0) {
    throw new AppError(400, 'NO_FILE', 'Ajoutez au moins un fichier.');
  }
  if (sheet.files.length + files.length > MAX_FILES_PER_SHEET) {
    throw new AppError(
      400,
      'TOO_MANY_FILES',
      `Une fiche contient au plus ${MAX_FILES_PER_SHEET} fichiers.`,
    );
  }

  const stored = await storeFiles(user, files);
  try {
    sheet.files.push(...stored);
    await sheet.save();
    return toSheet(sheet, user);
  } catch (error) {
    await discardFiles(
      user.id,
      stored.map((file) => file.storageKey),
      totalSize(stored),
    );
    throw error;
  }
}

/** Retire un fichier d'une fiche ; il doit toujours en rester au moins un. */
export async function removeSheetFile(
  user: UserDocument,
  sheetId: string,
  fileId: string,
): Promise<Sheet> {
  const sheet = await findEditableSheet(user, sheetId);
  if (isSheetLocked(sheet)) {
    throw sheetLocked();
  }
  const file = sheet.files.id(fileId);
  if (!file) {
    throw fileNotFound();
  }
  if (sheet.files.length === 1) {
    throw new AppError(409, 'LAST_FILE', 'Une fiche doit garder au moins un fichier.');
  }
  const { storageKey, size } = file;
  file.deleteOne();
  await sheet.save();
  await discardFiles(user.id, [storageKey], size);
  return toSheet(sheet, user);
}

/**
 * Lien de téléchargement temporaire (5 minutes) vers un fichier d'une fiche visible.
 * Le téléchargement est compté, sauf pour le propriétaire.
 */
export async function createDownloadLink(
  user: UserDocument,
  sheetId: string,
  fileId: string,
): Promise<DownloadLinkResponse> {
  const sheet = await findVisibleSheet(user, sheetId);
  const file = sheet.files.id(fileId);
  if (!file) {
    throw fileNotFound();
  }
  const url = await getStorage().getDownloadUrl(
    file.storageKey,
    file.originalName,
    DOWNLOAD_LINK_TTL_SECONDS,
  );
  if (!isSheetOwner(user, sheet)) {
    await SheetModel.updateOne({ _id: sheet._id }, { $inc: { downloadsCount: 1 } });
  }
  return {
    url,
    expiresAt: new Date(Date.now() + DOWNLOAD_LINK_TTL_SECONDS * 1000).toISOString(),
  };
}
