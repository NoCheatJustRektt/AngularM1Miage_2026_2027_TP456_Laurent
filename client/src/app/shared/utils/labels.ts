import type {
  FileTypeFilter,
  Level,
  SheetSort,
  SheetStatus,
  SheetVisibility,
  Subject,
} from '@studyshare/shared';

/** Libellés français des niveaux d'études. */
export const LEVEL_LABELS: Record<Level, string> = {
  L1: 'Licence 1',
  L2: 'Licence 2',
  L3: 'Licence 3',
  M1: 'Master 1',
  M2: 'Master 2',
  other: 'Autre',
};

/** Libellés français des matières. */
export const SUBJECT_LABELS: Record<Subject, string> = {
  'computer-science': 'Informatique',
  mathematics: 'Mathématiques',
  management: 'Gestion',
  economics: 'Économie',
  law: 'Droit',
  languages: 'Langues',
  physics: 'Physique',
  chemistry: 'Chimie',
  biology: 'Biologie',
  other: 'Autre',
};

/** Libellés français des états d'une fiche. */
export const STATUS_LABELS: Record<SheetStatus, string> = {
  draft: 'Brouillon',
  published: 'Publiée',
  reported: 'Signalée',
  archived: 'Archivée',
};

export const VISIBILITY_LABELS: Record<SheetVisibility, string> = {
  public: 'Publique',
  private: 'Privée',
};

/** Libellés du filtre « type de fichier » de la recherche. */
export const FILE_TYPE_LABELS: Record<FileTypeFilter, string> = {
  pdf: 'PDF',
  image: 'Image (PNG, JPG)',
};

/** Libellés des tris de la recherche. */
export const SORT_LABELS: Record<SheetSort, string> = {
  relevance: 'Pertinence',
  recent: 'Plus récentes',
  downloads: 'Plus téléchargées',
};
