// Création rapide de données de test (voir docs/TESTS.md, « Règles d'écriture »).
import { randomUUID } from 'node:crypto';

import bcrypt from 'bcryptjs';

import type { Level, SheetStatus, SheetVisibility, Subject, UserRole } from '@studyshare/shared';

import { env } from '../config/env.js';
import { createToken } from '../modules/auth/auth.service.js';
import { type SheetDocument, SheetModel } from '../modules/sheets/sheet.model.js';
import { type UserDocument, UserModel } from '../modules/users/user.model.js';
import { getStorage } from '../storage/index.js';
import { PDF_BYTES } from './fixtures.js';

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

interface CreateSheetOptions {
  title?: string;
  subject?: Subject;
  level?: Level;
  visibility?: SheetVisibility;
  status?: SheetStatus;
  archivedByModerator?: boolean;
  /** Nombre de fichiers PDF attachés (1 par défaut). */
  fileCount?: number;
}

/**
 * Crée une fiche en base pour `owner`, avec de vrais fichiers dans le stockage
 * et le quota correspondant.
 */
export async function createSheet(
  owner: UserDocument,
  options: CreateSheetOptions = {},
): Promise<SheetDocument> {
  const files = [];
  for (let index = 0; index < (options.fileCount ?? 1); index += 1) {
    const storageKey = `users/${owner.id}/${randomUUID()}.pdf`;
    await getStorage().upload(storageKey, PDF_BYTES, 'application/pdf');
    files.push({
      storageKey,
      originalName: `fiche-${index + 1}.pdf`,
      mimeType: 'application/pdf',
      size: PDF_BYTES.length,
    });
  }
  await UserModel.updateOne(
    { _id: owner._id },
    { $inc: { storageUsed: files.length * PDF_BYTES.length } },
  );

  const status = options.status ?? 'draft';
  return SheetModel.create({
    title: options.title ?? 'Fiche de test',
    subject: options.subject ?? 'computer-science',
    level: options.level ?? 'M1',
    owner: owner._id,
    visibility: options.visibility ?? 'private',
    status,
    archivedByModerator: options.archivedByModerator ?? false,
    publishedAt: status === 'draft' ? null : new Date(),
    files,
  });
}
