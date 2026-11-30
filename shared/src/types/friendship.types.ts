// Amis et profils renvoyés par l'API (voir docs/APIs.md, « Utilisateurs » et « Amis »).
import type {
  FriendRequestAction,
  FriendshipStatus,
  UserRelation,
} from '../constants/friendship.constants.js';
import type { PublicUser } from './user.types.js';

/** Un utilisateur trouvé par la recherche, avec son lien avec moi. */
export interface UserSearchResult extends PublicUser {
  relation: UserRelation;
}

/** Profil d'un utilisateur (GET /api/users/:userId). */
export interface UserProfile extends PublicUser {
  relation: UserRelation;
  publicSheetsCount: number;
}

/** Une invitation en attente : `user` est l'autre personne (expéditeur ou destinataire). */
export interface FriendRequest {
  id: string;
  user: PublicUser;
  createdAt: string;
}

export interface SendFriendRequestRequest {
  userId: string;
}

/** `accepted` si l'autre utilisateur m'avait déjà invité : l'amitié est alors immédiate. */
export interface FriendRequestResponse {
  id: string;
  status: FriendshipStatus;
}

export interface RespondFriendRequestRequest {
  action: FriendRequestAction;
}
