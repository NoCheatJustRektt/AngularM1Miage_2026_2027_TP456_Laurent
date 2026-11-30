// Annuaire des utilisateurs : recherche par nom et profil d'un autre utilisateur.
// Séparé de user.service.ts, qu'utilisent les autres modules : il dépend lui-même des amis
// et des fiches, sans créer d'import circulaire.
import mongoose from 'mongoose';

import { USER_SEARCH_LIMIT, type UserProfile, type UserSearchResult } from '@studyshare/shared';

import { AppError } from '../../core/errors.js';
import { getRelations } from '../friends/friend.service.js';
import { countPublicSheets } from '../sheets/sheet-search.service.js';
import { toPublicUser } from './user.mapper.js';
import { type UserDocument, UserModel } from './user.model.js';
import { findUserById } from './user.service.js';

/** Échappe les caractères spéciaux : le texte tapé est cherché tel quel, jamais comme un motif. */
function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Utilisateurs dont le nom contient `query` (moi exclu), triés par nom, avec notre lien. */
export async function searchUsers(me: UserDocument, query: string): Promise<UserSearchResult[]> {
  const users = await UserModel.find({
    // trusted() : opérateurs voulus par le code, à ne pas neutraliser par sanitizeFilter
    // (core/db.ts). Le texte tapé est échappé : il ne peut pas devenir un motif.
    username: mongoose.trusted({ $regex: escapeRegExp(query.toLowerCase()) }),
    _id: mongoose.trusted({ $ne: me._id }),
  })
    .sort({ username: 1 })
    .limit(USER_SEARCH_LIMIT);
  const relations = await getRelations(
    me,
    users.map((user) => user.id),
  );
  return users.map((user) => ({
    ...toPublicUser(user),
    relation: relations.get(user.id) ?? 'none',
  }));
}

/** Profil public d'un utilisateur, avec notre lien et son nombre de fiches publiques. */
export async function getUserProfile(me: UserDocument, userId: string): Promise<UserProfile> {
  const user = await findUserById(userId);
  if (!user) {
    throw new AppError(404, 'USER_NOT_FOUND', 'Utilisateur introuvable.');
  }
  const [relations, publicSheetsCount] = await Promise.all([
    getRelations(me, [user.id]),
    countPublicSheets(user.id),
  ]);
  return {
    ...toPublicUser(user),
    relation: relations.get(user.id) ?? 'none',
    publicSheetsCount,
  };
}
