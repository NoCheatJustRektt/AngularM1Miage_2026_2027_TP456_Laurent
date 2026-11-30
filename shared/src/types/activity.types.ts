// Activités du fil renvoyées par l'API (voir docs/APIs.md, « Fil d'activité »).
import type { ActivityType } from '../constants/activity.constants.js';
import type { GroupRef } from './group.types.js';
import type { SheetSummary } from './sheet.types.js';
import type { PublicUser } from './user.types.js';

/**
 * Une activité d'un ami. Selon le type : `sheet` (fiche publiée), `targetUser` (nouvel ami,
 * membre ajouté) et `group` (groupe où le membre a été ajouté) ; les autres valent null.
 */
export interface Activity {
  id: string;
  type: ActivityType;
  actor: PublicUser;
  sheet: SheetSummary | null;
  targetUser: PublicUser | null;
  group: GroupRef | null;
  createdAt: string;
}
