// Règles des groupes et des partages (voir docs/MODELE_DONNEES.md, « groups » et « shares »).

export const GROUP_NAME_MIN_LENGTH = 3;
export const GROUP_NAME_MAX_LENGTH = 60;
export const GROUP_DESCRIPTION_MAX_LENGTH = 500;
/** Nombre maximal de membres d'un groupe, créateur compris. */
export const GROUP_MAX_MEMBERS = 50;

/** Destinataire d'un partage : un ami ou un groupe. */
export const SHARE_TARGET_TYPES = ['user', 'group'] as const;
export type ShareTargetType = (typeof SHARE_TARGET_TYPES)[number];
