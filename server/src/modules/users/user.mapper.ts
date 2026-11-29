import type { Level, PublicUser, User, UserRole } from '@studyshare/shared';

import type { UserDocument } from './user.model.js';

/** Ce que les autres utilisateurs voient : jamais d'e-mail, de rôle ni de hash. */
export function toPublicUser(user: UserDocument): PublicUser {
  return {
    id: user.id,
    username: user.username,
    program: user.program ?? null,
    level: (user.level as Level | null | undefined) ?? null,
    bio: user.bio ?? null,
  };
}

/** L'utilisateur connecté, pour lui-même. Le hash du mot de passe n'est jamais renvoyé. */
export function toUser(user: UserDocument): User {
  return {
    ...toPublicUser(user),
    email: user.email,
    role: user.role as UserRole,
    storageUsed: user.storageUsed,
    createdAt: user.createdAt.toISOString(),
  };
}
