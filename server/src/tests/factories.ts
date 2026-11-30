// Création rapide de données de test (voir docs/TESTS.md, « Règles d'écriture »).
import { randomUUID } from 'node:crypto';

import bcrypt from 'bcryptjs';

import type {
  AcceptedMimeType,
  Level,
  SheetStatus,
  SheetVisibility,
  Subject,
  UserRole,
} from '@studyshare/shared';

import { env } from '../config/env.js';
import { createToken } from '../modules/auth/auth.service.js';
import { FriendshipModel, toPairKey } from '../modules/friends/friendship.model.js';
import { type GroupDocument, GroupModel } from '../modules/groups/group.model.js';
import { type SheetDocument, SheetModel } from '../modules/sheets/sheet.model.js';
import { type UserDocument, UserModel } from '../modules/users/user.model.js';
import { getStorage } from '../storage/index.js';
import { PDF_BYTES, PNG_BYTES } from './fixtures.js';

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
  description?: string;
  tags?: string[];
  subject?: Subject;
  level?: Level;
  visibility?: SheetVisibility;
  status?: SheetStatus;
  archivedByModerator?: boolean;
  /** Nombre de fichiers attachés (1 par défaut). */
  fileCount?: number;
  /** Type des fichiers attachés (PDF par défaut). */
  mimeType?: Extract<AcceptedMimeType, 'application/pdf' | 'image/png'>;
  downloadsCount?: number;
  /** Date de publication (maintenant par défaut, sauf pour un brouillon). */
  publishedAt?: Date;
}

/**
 * Crée une fiche en base pour `owner`, avec de vrais fichiers dans le stockage
 * et le quota correspondant.
 */
export async function createSheet(
  owner: UserDocument,
  options: CreateSheetOptions = {},
): Promise<SheetDocument> {
  const mimeType = options.mimeType ?? 'application/pdf';
  const [bytes, extension] = mimeType === 'image/png' ? [PNG_BYTES, 'png'] : [PDF_BYTES, 'pdf'];
  const files = [];
  for (let index = 0; index < (options.fileCount ?? 1); index += 1) {
    const storageKey = `users/${owner.id}/${randomUUID()}.${extension}`;
    await getStorage().upload(storageKey, bytes, mimeType);
    files.push({
      storageKey,
      originalName: `fiche-${index + 1}.${extension}`,
      mimeType,
      size: bytes.length,
    });
  }
  await UserModel.updateOne(
    { _id: owner._id },
    { $inc: { storageUsed: files.length * bytes.length } },
  );

  const status = options.status ?? 'draft';
  return SheetModel.create({
    title: options.title ?? 'Fiche de test',
    description: options.description ?? null,
    tags: options.tags ?? [],
    subject: options.subject ?? 'computer-science',
    level: options.level ?? 'M1',
    owner: owner._id,
    visibility: options.visibility ?? 'private',
    status,
    archivedByModerator: options.archivedByModerator ?? false,
    downloadsCount: options.downloadsCount ?? 0,
    publishedAt: options.publishedAt ?? (status === 'draft' ? null : new Date()),
    files,
  });
}

/** Rend deux utilisateurs amis (invitation déjà acceptée). */
export async function makeFriends(a: UserDocument, b: UserDocument): Promise<void> {
  await FriendshipModel.create({
    requester: a._id,
    recipient: b._id,
    pairKey: toPairKey(a.id, b.id),
    status: 'accepted',
  });
}

/** Crée un groupe de `owner`, avec ces autres membres. */
export async function createGroup(
  owner: UserDocument,
  members: UserDocument[] = [],
  name = 'Groupe de révision',
): Promise<GroupDocument> {
  return GroupModel.create({
    name,
    owner: owner._id,
    members: [owner._id, ...members.map((member) => member._id)],
  });
}
