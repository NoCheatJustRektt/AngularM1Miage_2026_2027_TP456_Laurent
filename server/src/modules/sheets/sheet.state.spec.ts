import { describe, expect, it } from 'vitest';

import { SHEET_STATUSES, type SheetStatus } from '@studyshare/shared';

import type { AppError } from '../../core/errors.js';
import { assertTransition, canTransition, type TransitionActor } from './sheet.state.js';

const ALLOWED: [SheetStatus, SheetStatus, TransitionActor][] = [
  ['draft', 'published', 'owner'],
  ['published', 'draft', 'owner'],
  ['published', 'archived', 'owner'],
  ['archived', 'published', 'owner'],
  ['published', 'reported', 'system'],
  ['reported', 'published', 'moderator'],
  ['reported', 'archived', 'moderator'],
];

function isAllowed(from: SheetStatus, to: SheetStatus, actor: TransitionActor): boolean {
  return ALLOWED.some(([a, b, c]) => a === from && b === to && c === actor);
}

const sheet = (status: SheetStatus, archivedByModerator = false) => ({
  status,
  archivedByModerator,
});

describe('canTransition', () => {
  it.each(ALLOWED)('autorise %s → %s par %s', (from, to, actor) => {
    expect(canTransition(sheet(from), to, actor)).toBe(true);
  });

  it('refuse toutes les autres combinaisons', () => {
    const actors: TransitionActor[] = ['owner', 'moderator', 'system'];
    for (const from of SHEET_STATUSES) {
      for (const to of SHEET_STATUSES) {
        for (const actor of actors) {
          expect(canTransition(sheet(from), to, actor)).toBe(isAllowed(from, to, actor));
        }
      }
    }
  });

  it('interdit au propriétaire de passer lui-même une fiche à « signalée »', () => {
    expect(canTransition(sheet('published'), 'reported', 'owner')).toBe(false);
  });

  it('interdit au propriétaire de republier une fiche archivée par un modérateur', () => {
    expect(canTransition(sheet('archived', true), 'published', 'owner')).toBe(false);
  });
});

describe('assertTransition', () => {
  it('ne lève rien pour une transition autorisée', () => {
    expect(() => assertTransition(sheet('draft'), 'published', 'owner')).not.toThrow();
  });

  it('lève 409 INVALID_TRANSITION pour une transition interdite', () => {
    expect(() => assertTransition(sheet('draft'), 'archived', 'owner')).toThrow(
      expect.objectContaining({ status: 409, code: 'INVALID_TRANSITION' }) as AppError,
    );
  });

  it('lève 409 ARCHIVED_BY_MODERATOR pour republier une fiche archivée par un modérateur', () => {
    expect(() => assertTransition(sheet('archived', true), 'published', 'owner')).toThrow(
      expect.objectContaining({ code: 'ARCHIVED_BY_MODERATOR' }) as AppError,
    );
  });
});
