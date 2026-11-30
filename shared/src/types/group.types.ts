// Groupes et partages renvoyés par l'API (voir docs/APIs.md, « Groupes » et « Partages »).
import type { ShareTargetType } from '../constants/group.constants.js';
import type { SheetSummary } from './sheet.types.js';
import type { PublicUser } from './user.types.js';

export interface Group {
  id: string;
  name: string;
  description: string | null;
  owner: PublicUser;
  members: PublicUser[];
  createdAt: string;
}

/** Un groupe cité ailleurs (partage, fiche partagée) : juste son nom. */
export interface GroupRef {
  id: string;
  name: string;
}

export interface CreateGroupRequest {
  name: string;
  description?: string | null;
}

export type UpdateGroupRequest = Partial<CreateGroupRequest>;

export interface AddGroupMemberRequest {
  userId: string;
}

/** Un partage actif d'une de mes fiches. */
export type Share =
  | { id: string; targetType: 'user'; target: PublicUser; createdAt: string }
  | { id: string; targetType: 'group'; target: GroupRef; createdAt: string };

export interface CreateShareRequest {
  targetType: ShareTargetType;
  targetId: string;
}

/** Une fiche partagée avec moi : qui l'a partagée, directement ou par quel groupe, et quand. */
export interface SharedSheet extends SheetSummary {
  sharedBy: PublicUser;
  sharedVia: 'direct' | GroupRef;
  sharedAt: string;
}
