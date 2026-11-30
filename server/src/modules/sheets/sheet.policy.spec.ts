import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';

import type { SheetStatus, SheetVisibility } from '@studyshare/shared';

import { canEditSheet, canViewSheet, isSheetLocked, isSheetOwner } from './sheet.policy.js';

const ownerId = new Types.ObjectId();
const owner = { id: ownerId.toString(), role: 'user' };
const otherUser = { id: new Types.ObjectId().toString(), role: 'user' };
const moderator = { id: new Types.ObjectId().toString(), role: 'moderator' };

const sheet = (status: SheetStatus, visibility: SheetVisibility) => ({
  owner: ownerId,
  status,
  visibility,
});

// Matrice de docs/TESTS.md, « Priorité absolue : la règle d'accès » (partages : étape 5).
describe('canViewSheet', () => {
  it.each<[SheetStatus, SheetVisibility]>([
    ['draft', 'private'],
    ['published', 'public'],
    ['published', 'private'],
    ['reported', 'public'],
    ['archived', 'private'],
  ])('le propriétaire voit sa fiche %s %s', (status, visibility) => {
    expect(canViewSheet(owner, sheet(status, visibility))).toBe(true);
  });

  it.each<[SheetStatus, SheetVisibility, boolean]>([
    ['draft', 'public', false],
    ['published', 'public', true],
    ['published', 'private', false],
    ['reported', 'public', false],
    ['archived', 'public', false],
  ])('un autre utilisateur, fiche %s %s : %s', (status, visibility, expected) => {
    expect(canViewSheet(otherUser, sheet(status, visibility))).toBe(expected);
  });

  it('un destinataire d’un partage actif voit une fiche privée publiée', () => {
    expect(canViewSheet(otherUser, sheet('published', 'private'), { hasActiveShare: true })).toBe(
      true,
    );
  });

  it('un partage ne donne jamais accès à un brouillon', () => {
    expect(canViewSheet(otherUser, sheet('draft', 'private'), { hasActiveShare: true })).toBe(
      false,
    );
  });

  it.each<[SheetStatus, SheetVisibility, boolean]>([
    ['reported', 'private', true],
    ['published', 'private', false],
    ['draft', 'public', false],
  ])('un modérateur, fiche %s %s : %s', (status, visibility, expected) => {
    expect(canViewSheet(moderator, sheet(status, visibility))).toBe(expected);
  });
});

describe('canEditSheet et isSheetOwner', () => {
  it('seul le propriétaire peut modifier', () => {
    expect(canEditSheet(owner, sheet('published', 'public'))).toBe(true);
    expect(canEditSheet(otherUser, sheet('published', 'public'))).toBe(false);
    expect(canEditSheet(moderator, sheet('reported', 'public'))).toBe(false);
    expect(isSheetOwner(owner, sheet('draft', 'private'))).toBe(true);
  });
});

describe('isSheetLocked', () => {
  it('ne bloque que les fiches signalées', () => {
    expect(isSheetLocked(sheet('reported', 'public'))).toBe(true);
    expect(isSheetLocked(sheet('published', 'public'))).toBe(false);
  });
});
