// Valeurs fixes des fiches (voir docs/MODELE_DONNEES.md).

export const SHEET_STATUSES = ['draft', 'published', 'reported', 'archived'] as const;
export type SheetStatus = (typeof SHEET_STATUSES)[number];

export const SHEET_VISIBILITIES = ['public', 'private'] as const;
export type SheetVisibility = (typeof SHEET_VISIBILITIES)[number];

export const LEVELS = ['L1', 'L2', 'L3', 'M1', 'M2', 'other'] as const;
export type Level = (typeof LEVELS)[number];

export const SUBJECTS = [
  'computer-science',
  'mathematics',
  'management',
  'economics',
  'law',
  'languages',
  'physics',
  'chemistry',
  'biology',
  'other',
] as const;
export type Subject = (typeof SUBJECTS)[number];

export const SHEET_TITLE_MIN_LENGTH = 3;
export const SHEET_TITLE_MAX_LENGTH = 120;
export const SHEET_DESCRIPTION_MAX_LENGTH = 2000;
export const MAX_TAGS_PER_SHEET = 10;
export const TAG_MIN_LENGTH = 2;
export const TAG_MAX_LENGTH = 30;

/** Durée de validité d'un lien de téléchargement, en secondes. */
export const DOWNLOAD_LINK_TTL_SECONDS = 300;

/** Nombre de signalements ouverts à partir duquel une fiche passe à l'état « signalée ». */
export const REPORT_THRESHOLD = 3;

/** Tris proposés par la recherche. */
export const SHEET_SORTS = ['relevance', 'recent', 'downloads'] as const;
export type SheetSort = (typeof SHEET_SORTS)[number];

/** Filtre « type de fichier » de la recherche. */
export const FILE_TYPE_FILTERS = ['pdf', 'image'] as const;
export type FileTypeFilter = (typeof FILE_TYPE_FILTERS)[number];

/** Longueur maximale des mots-clés tapés dans la recherche. */
export const SEARCH_QUERY_MAX_LENGTH = 100;

/** Nombre de fiches de la section « Récemment ajoutées ». */
export const RECENT_SHEETS_DEFAULT_LIMIT = 12;
