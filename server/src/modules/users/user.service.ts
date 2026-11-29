import { isValidObjectId } from 'mongoose';
import type { z } from 'zod';

import { AppError } from '../../core/errors.js';
import { type UserDocument, UserModel } from './user.model.js';
import type { updateProfileSchema } from './user.schemas.js';

type ProfileChanges = z.output<typeof updateProfileSchema>;

/** L'utilisateur correspondant à cet identifiant, ou null s'il n'existe pas (ou plus). */
export async function findUserById(userId: string): Promise<UserDocument | null> {
  if (!isValidObjectId(userId)) {
    return null;
  }
  return UserModel.findById(userId);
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
