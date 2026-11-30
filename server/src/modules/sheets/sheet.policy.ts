// Règle d'accès aux fiches, écrite à un seul endroit (voir docs/MODELE_DONNEES.md, « Règle d'accès »).
// Fonctions pures : les données nécessaires (partages…) leur sont fournies par le service.
// canViewSheet (une fiche) et buildVisibleSheetsFilter (une liste) appliquent la même règle.
import mongoose, { type Types } from 'mongoose';

import type { SheetStatus, SheetVisibility, UserRole } from '@studyshare/shared';

interface PolicyUser {
  id: string;
  role: UserRole | string;
}

interface PolicySheet {
  owner: Types.ObjectId | { toString(): string };
  status: SheetStatus | string;
  visibility: SheetVisibility | string;
}

export interface SheetAccessContext {
  /** Un partage actif existe vers l'utilisateur ou l'un de ses groupes (étape 5). */
  hasActiveShare?: boolean;
}

export function isSheetOwner(user: PolicyUser, sheet: PolicySheet): boolean {
  return sheet.owner.toString() === user.id;
}

/**
 * Un utilisateur voit une fiche s'il en est le propriétaire, s'il est modérateur et qu'elle est
 * signalée, ou si elle est publiée et soit publique, soit partagée avec lui.
 */
export function canViewSheet(
  user: PolicyUser,
  sheet: PolicySheet,
  context: SheetAccessContext = {},
): boolean {
  if (isSheetOwner(user, sheet)) {
    return true;
  }
  if (user.role === 'moderator' && sheet.status === 'reported') {
    return true;
  }
  if (sheet.status !== 'published') {
    return false;
  }
  return sheet.visibility === 'public' || context.hasActiveShare === true;
}

/** Seul le propriétaire modifie, change l'état, partage ou supprime sa fiche. */
export function canEditSheet(user: PolicyUser, sheet: PolicySheet): boolean {
  return isSheetOwner(user, sheet);
}

/** Une fiche signalée est gelée en attendant la décision d'un modérateur. */
export function isSheetLocked(sheet: PolicySheet): boolean {
  return sheet.status === 'reported';
}

export interface VisibleSheetsOptions {
  /** Fiches partagées avec l'utilisateur ou l'un de ses groupes (étape 5). */
  sharedSheetIds?: (Types.ObjectId | string)[];
}

/**
 * Filtre MongoDB des fiches qu'un utilisateur peut trouver dans une liste (recherche…) :
 * fiches publiées, et publiques, ou à lui, ou partagées avec lui. Jamais un brouillon,
 * une fiche archivée ou signalée, même pour un modérateur (il les voit dans sa file).
 */
export function buildVisibleSheetsFilter(
  user: PolicyUser,
  { sharedSheetIds = [] }: VisibleSheetsOptions = {},
) {
  const allowed: Record<string, unknown>[] = [{ visibility: 'public' }, { owner: user.id }];
  if (sharedSheetIds.length > 0) {
    // trusted() : opérateur voulu par le code, à ne pas neutraliser par sanitizeFilter (core/db.ts).
    allowed.push({ _id: mongoose.trusted({ $in: sharedSheetIds }) });
  }
  return { status: 'published' as const, $or: allowed };
}
