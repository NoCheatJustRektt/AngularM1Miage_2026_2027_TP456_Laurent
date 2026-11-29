import type { NextFunction, Request, RequestHandler, Response } from 'express';

import type { UserRole } from '@studyshare/shared';

import { verifyToken } from '../../modules/auth/auth.service.js';
import type { UserDocument } from '../../modules/users/user.model.js';
import { findUserById } from '../../modules/users/user.service.js';
import { AppError } from '../errors.js';

declare module 'express-serve-static-core' {
  interface Request {
    /** Utilisateur connecté, renseigné par requireAuth. */
    user?: UserDocument;
  }
}

const BEARER_PATTERN = /^Bearer\s+(\S+)$/i;

/**
 * Exige un jeton valide dans l'en-tête `Authorization: Bearer <jeton>`.
 * L'utilisateur est rechargé depuis la base : un compte supprimé perd immédiatement l'accès.
 */
export async function requireAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  const token = BEARER_PATTERN.exec(req.get('authorization') ?? '')?.[1];
  if (!token) {
    throw new AppError(401, 'UNAUTHENTICATED', 'Connexion requise.');
  }

  const { userId } = verifyToken(token);
  const user = await findUserById(userId);
  if (!user) {
    throw new AppError(401, 'UNAUTHENTICATED', 'Session invalide ou expirée. Reconnectez-vous.');
  }

  req.user = user;
  next();
}

/** Réserve la suite de la route aux rôles indiqués (à placer après requireAuth). */
export function requireRole(...roles: UserRole[]): RequestHandler {
  return (req, _res, next) => {
    const user = getAuthenticatedUser(req);
    if (!roles.includes(user.role as UserRole)) {
      throw new AppError(403, 'FORBIDDEN', "Vous n'avez pas les droits nécessaires.");
    }
    next();
  };
}

/** L'utilisateur connecté (la route doit être protégée par requireAuth). */
export function getAuthenticatedUser(req: Request): UserDocument {
  if (!req.user) {
    throw new AppError(401, 'UNAUTHENTICATED', 'Connexion requise.');
  }
  return req.user;
}
