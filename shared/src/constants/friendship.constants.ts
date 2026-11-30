// Règles des amitiés (voir docs/MODELE_DONNEES.md, collection « friendships »).

export const FRIENDSHIP_STATUSES = ['pending', 'accepted', 'declined'] as const;
export type FriendshipStatus = (typeof FRIENDSHIP_STATUSES)[number];

/** Réponses possibles à une invitation reçue. */
export const FRIEND_REQUEST_ACTIONS = ['accept', 'decline'] as const;
export type FriendRequestAction = (typeof FRIEND_REQUEST_ACTIONS)[number];

/** Sens d'une liste d'invitations : reçues ou envoyées. */
export const FRIEND_REQUEST_DIRECTIONS = ['received', 'sent'] as const;
export type FriendRequestDirection = (typeof FRIEND_REQUEST_DIRECTIONS)[number];

/** Lien entre l'utilisateur connecté et un autre utilisateur. */
export const USER_RELATIONS = [
  'self',
  'none',
  'friend',
  'request_sent',
  'request_received',
] as const;
export type UserRelation = (typeof USER_RELATIONS)[number];

/** Recherche d'utilisateurs : nombre minimal de caractères et nombre maximal de résultats. */
export const USER_SEARCH_MIN_LENGTH = 2;
export const USER_SEARCH_LIMIT = 20;
