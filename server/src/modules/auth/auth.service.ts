import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import type { z } from 'zod';

import type { UserRole } from '@studyshare/shared';

import { env } from '../../config/env.js';
import { AppError } from '../../core/errors.js';
import { type UserDocument, UserModel } from '../users/user.model.js';
import type { loginSchema, registerSchema } from './auth.schemas.js';

type RegisterInput = z.output<typeof registerSchema>;
type LoginInput = z.output<typeof loginSchema>;

export interface TokenPayload {
  userId: string;
  role: UserRole;
}

export interface AuthResult {
  token: string;
  user: UserDocument;
}

const INVALID_CREDENTIALS = new AppError(
  401,
  'INVALID_CREDENTIALS',
  'E-mail ou mot de passe incorrect.',
);
const INVALID_SESSION = new AppError(
  401,
  'UNAUTHENTICATED',
  'Session invalide ou expirée. Reconnectez-vous.',
);

// Hash de référence comparé quand l'e-mail est inconnu : la réponse prend le même temps
// que pour un mauvais mot de passe, sans révéler si le compte existe.
let dummyHash: Promise<string> | undefined;
function getDummyHash(): Promise<string> {
  dummyHash ??= bcrypt.hash('studyshare-dummy-password', env.BCRYPT_ROUNDS);
  return dummyHash;
}

function isDuplicateKeyError(error: unknown): error is { keyPattern: Record<string, unknown> } {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 11000;
}

/** Crée un jeton JWT signé (HS256) pour cet utilisateur. */
export function createToken(user: UserDocument): string {
  return jwt.sign({ role: user.role }, env.JWT_SECRET, {
    algorithm: 'HS256',
    subject: user.id,
    expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  });
}

/** Vérifie la signature et l'expiration d'un jeton ; lève 401 UNAUTHENTICATED sinon. */
export function verifyToken(token: string): TokenPayload {
  try {
    const payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] });
    if (typeof payload === 'string' || !payload.sub) {
      throw INVALID_SESSION;
    }
    return { userId: payload.sub, role: payload['role'] as UserRole };
  } catch {
    throw INVALID_SESSION;
  }
}

/** Crée un compte (mot de passe haché avec bcrypt) et ouvre une session. */
export async function register({ username, email, password }: RegisterInput): Promise<AuthResult> {
  const [isUsernameTaken, isEmailTaken] = await Promise.all([
    UserModel.exists({ username }),
    UserModel.exists({ email }),
  ]);
  if (isUsernameTaken) {
    throw new AppError(409, 'USERNAME_TAKEN', "Ce nom d'utilisateur est déjà pris.");
  }
  if (isEmailTaken) {
    throw new AppError(409, 'EMAIL_TAKEN', 'Un compte existe déjà avec cet e-mail.');
  }

  const passwordHash = await bcrypt.hash(password, env.BCRYPT_ROUNDS);
  try {
    const user = await UserModel.create({ username, email, passwordHash });
    return { token: createToken(user), user };
  } catch (error) {
    // Deux inscriptions simultanées : l'index unique de MongoDB tranche.
    if (isDuplicateKeyError(error)) {
      throw 'username' in error.keyPattern
        ? new AppError(409, 'USERNAME_TAKEN', "Ce nom d'utilisateur est déjà pris.")
        : new AppError(409, 'EMAIL_TAKEN', 'Un compte existe déjà avec cet e-mail.');
    }
    throw error;
  }
}

/** Vérifie l'e-mail et le mot de passe, puis ouvre une session. Message identique dans tous les cas d'échec. */
export async function login({ email, password }: LoginInput): Promise<AuthResult> {
  const user = await UserModel.findOne({ email }).select('+passwordHash');
  const isPasswordValid = await bcrypt.compare(
    password,
    user?.passwordHash ?? (await getDummyHash()),
  );
  if (!user || !isPasswordValid) {
    throw INVALID_CREDENTIALS;
  }
  return { token: createToken(user), user };
}
