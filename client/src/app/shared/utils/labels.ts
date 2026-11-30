import type {
  FileTypeFilter,
  Level,
  PublicUser,
  ReportReason,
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

/** Études d'un étudiant : « MIAGE · Master 1 », ou seulement l'une des deux, ou rien. */
export function describeStudies(user: Pick<PublicUser, 'program' | 'level'>): string {
  return [user.program, user.level ? LEVEL_LABELS[user.level] : null]
    .filter((part): part is string => Boolean(part))
    .join(' · ');
}

/** Libellés des motifs de signalement. */
export const REPORT_REASON_LABELS: Record<ReportReason, string> = {
  inappropriate: 'Contenu inapproprié',
  copyright: 'Droits d’auteur',
  spam: 'Spam',
  other: 'Autre',
};
