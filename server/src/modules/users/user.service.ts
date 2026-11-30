import mongoose, { isValidObjectId } from 'mongoose';
import type { z } from 'zod';

import { type QuotaResponse, USER_QUOTA_BYTES } from '@studyshare/shared';

import { AppError } from '../../core/errors.js';
import { type UserDocument, UserModel } from './user.model.js';
import type { updateProfileSchema } from './user.schemas.js';

type ProfileChanges = z.output<typeof updateProfileSchema>;

const BYTES_PER_MEGABYTE = 1024 * 1024;

/** L'utilisateur correspondant à cet identifiant, ou null s'il n'existe pas (ou plus). */
export async function findUserById(userId: string): Promise<UserDocument | null> {
  if (!isValidObjectId(userId)) {
    return null;
  }
  return UserModel.findById(userId);
}

/** Les utilisateurs existants parmi ces identifiants, indexés par identifiant. */
export async function findUsersByIds(userIds: string[]): Promise<Map<string, UserDocument>> {
  const ids = [...new Set(userIds)].filter((id) => isValidObjectId(id));
  if (ids.length === 0) {
    return new Map();
  }
  // trusted() : opérateur voulu par le code, à ne pas neutraliser par sanitizeFilter (core/db.ts).
  const users = await UserModel.find({ _id: mongoose.trusted({ $in: ids }) });
  return new Map(users.map((user) => [user.id, user]));
}

/** Met à jour les champs modifiables du profil (filière, niveau, présentation). */
export async function updateProfile(
  userId: string,
  changes: ProfileChanges,
): Promise<UserDocument> {
  const definedChanges = Object.fromEntries(
    Object.entries(changes).filter(([, value]) => value !== undefined),
  );
  const user = await UserModel.findByIdAndUpdate(
    userId,
    { $set: definedChanges },
    { returnDocument: 'after', runValidators: true },
  );
  if (!user) {
    throw new AppError(404, 'USER_NOT_FOUND', 'Utilisateur introuvable.');
  }
  return user;
}

/** Espace utilisé et espace disponible au total, en octets. */
export function getQuota(user: UserDocument): QuotaResponse {
  return { used: user.storageUsed, limit: USER_QUOTA_BYTES };
}

/**
 * Réserve `bytes` octets dans le quota de l'utilisateur, en une seule opération atomique :
 * deux envois simultanés ne peuvent pas dépasser le quota. Lève 403 QUOTA_EXCEEDED sinon.
 */
export async function reserveStorage(userId: string, bytes: number): Promise<void> {
  const reserved = await UserModel.findOneAndUpdate(
    // trusted() : opérateur volontaire, à ne pas neutraliser par sanitizeFilter (core/db.ts).
    { _id: userId, storageUsed: mongoose.trusted({ $lte: USER_QUOTA_BYTES - bytes }) },
    { $inc: { storageUsed: bytes } },
  );
  if (reserved) {
    return;
  }
  const user = await UserModel.findById(userId);
  const remaining = Math.max(0, USER_QUOTA_BYTES - (user?.storageUsed ?? 0));
  const remainingMb = (remaining / BYTES_PER_MEGABYTE).toFixed(1).replace('.', ',');
  throw new AppError(
    403,
    'QUOTA_EXCEEDED',
    `Espace de stockage insuffisant : il vous reste ${remainingMb} Mo.`,
  );
}

/** Libère `bytes` octets du quota (sans jamais descendre sous zéro). */
export async function releaseStorage(userId: string, bytes: number): Promise<void> {
  await UserModel.updateOne(
    { _id: userId },
    [{ $set: { storageUsed: { $max: [0, { $subtract: ['$storageUsed', bytes] }] } } }],
    { updatePipeline: true },
  );
}

/** Donne le rôle modérateur au compte de cet e-mail (script make-moderator). */
export async function grantModeratorRole(email: string): Promise<UserDocument> {
  const user = await UserModel.findOneAndUpdate(
    { email: email.trim().toLowerCase() },
    { role: 'moderator' },
    { returnDocument: 'after' },
  );
  if (!user) {
    throw new AppError(404, 'USER_NOT_FOUND', `Aucun compte avec l'e-mail ${email}.`);
  }
  return user;
}
