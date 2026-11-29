// Création rapide de données de test (voir docs/TESTS.md, « Règles d'écriture »).
import bcrypt from 'bcryptjs';

import type { UserRole } from '@studyshare/shared';

import { env } from '../config/env.js';
import { createToken } from '../modules/auth/auth.service.js';
import { type UserDocument, UserModel } from '../modules/users/user.model.js';

export const DEFAULT_TEST_PASSWORD = 'motdepasse1';

let userCount = 0;

interface CreateUserOptions {
  username?: string;
  email?: string;
  password?: string;
  role?: UserRole;
}

export interface TestUser {
  user: UserDocument;
  password: string;
  /** Jeton valide, prêt pour l'en-tête Authorization. */
  token: string;
}

/** Crée un utilisateur en base, avec son mot de passe en clair et un jeton de session. */
export async function createUser(options: CreateUserOptions = {}): Promise<TestUser> {
  userCount += 1;
  const password = options.password ?? DEFAULT_TEST_PASSWORD;
  const user = await UserModel.create({
    username: options.username ?? `etudiant${userCount}`,
    email: options.email ?? `etudiant${userCount}@example.net`,
    passwordHash: await bcrypt.hash(password, env.BCRYPT_ROUNDS),
    role: options.role ?? 'user',
  });
  return { user, password, token: createToken(user) };
}

/** En-tête Authorization pour Supertest : `.set(authHeader(token))`. */
export function authHeader(token: string): { Authorization: string } {
  return { Authorization: `Bearer ${token}` };
}
