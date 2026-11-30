// Cycle de vie d'une fiche (voir docs/MODELE_DONNEES.md, « Cycle de vie d'une fiche »).
import type { SheetStatus } from '@studyshare/shared';

import { AppError } from '../../core/errors.js';

/** Qui demande le changement d'état. */
export type TransitionActor = 'owner' | 'moderator' | 'system';

interface Transition {
  from: SheetStatus;
  to: SheetStatus;
  actor: TransitionActor;
}

const ALLOWED_TRANSITIONS: readonly Transition[] = [
  { from: 'draft', to: 'published', actor: 'owner' },
  { from: 'published', to: 'draft', actor: 'owner' },
  { from: 'published', to: 'archived', actor: 'owner' },
  { from: 'archived', to: 'published', actor: 'owner' },
  { from: 'published', to: 'reported', actor: 'system' },
  { from: 'reported', to: 'published', actor: 'moderator' },
  { from: 'reported', to: 'archived', actor: 'moderator' },
];

interface SheetStateSnapshot {
  status: SheetStatus;
  archivedByModerator: boolean;
}

/** Vrai si cet acteur peut faire passer la fiche de son état actuel à `to`. */
export function canTransition(
  sheet: SheetStateSnapshot,
  to: SheetStatus,
  actor: TransitionActor,
): boolean {
  if (sheet.status === 'archived' && to === 'published' && sheet.archivedByModerator) {
    return false;
  }
  return ALLOWED_TRANSITIONS.some(
    (transition) =>
      transition.from === sheet.status && transition.to === to && transition.actor === actor,
  );
}

/**
 * Vérifie un changement d'état et lève une erreur 409 s'il n'est pas autorisé.
 * Une fiche archivée par un modérateur ne peut pas être republiée par son propriétaire.
 */
export function assertTransition(
  sheet: SheetStateSnapshot,
  to: SheetStatus,
  actor: TransitionActor,
): void {
  if (canTransition(sheet, to, actor)) {
    return;
  }
  if (sheet.status === 'archived' && sheet.archivedByModerator && to === 'published') {
    throw new AppError(
      409,
      'ARCHIVED_BY_MODERATOR',
      'Cette fiche a été archivée par un modérateur : elle ne peut pas être republiée.',
    );
  }
  throw new AppError(
    409,
    'INVALID_TRANSITION',
    `Impossible de passer une fiche de l'état « ${sheet.status} » à l'état « ${to} ».`,
  );
}
