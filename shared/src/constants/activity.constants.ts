// Fil d'activité (voir docs/MODELE_DONNEES.md, collection « activities »).

export const ACTIVITY_TYPES = [
  'sheet.published',
  'friendship.accepted',
  'group.member_added',
] as const;
export type ActivityType = (typeof ACTIVITY_TYPES)[number];

/** Durée de conservation d'une activité : au-delà, MongoDB la supprime (index TTL). */
export const ACTIVITY_RETENTION_DAYS = 90;
