// Fiches renvoyées par l'API (voir docs/APIs.md, « Objets renvoyés »).
import type { AcceptedMimeType } from '../constants/files.constants.js';
import type {
  FileTypeFilter,
  Level,
  SheetSort,
  SheetStatus,
  SheetVisibility,
  Subject,
} from '../constants/sheet.constants.js';
import type { PublicUser } from './user.types.js';

/** Un fichier attaché à une fiche. Son chemin de stockage n'est jamais exposé. */
export interface SheetFile {
  id: string;
  originalName: string;
  mimeType: AcceptedMimeType;
  size: number;
}

export interface Sheet {
  id: string;
  title: string;
  description: string | null;
  subject: Subject;
  level: Level;
  tags: string[];
  owner: PublicUser;
  visibility: SheetVisibility;
  status: SheetStatus;
  archivedByModerator: boolean;
  files: SheetFile[];
  downloadsCount: number;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Version allégée pour les listes. */
export interface SheetSummary extends Omit<Sheet, 'description' | 'files'> {
  fileCount: number;
  fileTypes: AcceptedMimeType[];
}

/** Informations d'une fiche saisies dans le formulaire (création et modification). */
export interface SheetMetadata {
  title: string;
  description?: string | null;
  subject: Subject;
  level: Level;
  tags?: string[];
  visibility?: SheetVisibility;
}

export type UpdateSheetRequest = Partial<SheetMetadata>;

/** Réponse de GET /api/sheets/mine : une page de fiches et le nombre de fiches par état. */
export interface MySheetsResponse {
  items: SheetSummary[];
  page: number;
  limit: number;
  total: number;
  counts: Record<SheetStatus, number>;
}

export interface ChangeSheetStatusRequest {
  status: SheetStatus;
}

export interface QuotaResponse {
  used: number;
  limit: number;
}

/** Lien temporaire de téléchargement d'un fichier. */
export interface DownloadLinkResponse {
  url: string;
  expiresAt: string;
}

/** Paramètres de GET /api/sheets/search (tous facultatifs). */
export interface SheetSearchQuery {
  q?: string;
  subject?: Subject;
  level?: Level;
  fileType?: FileTypeFilter;
  /** Défaut : `relevance` si `q` est renseigné, sinon `recent`. */
  sort?: SheetSort;
  page?: number;
  limit?: number;
}
