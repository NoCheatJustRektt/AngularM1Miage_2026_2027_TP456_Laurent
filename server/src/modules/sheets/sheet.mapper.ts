import type {
  AcceptedMimeType,
  Level,
  Sheet,
  SheetFile,
  SheetStatus,
  SheetSummary,
  SheetVisibility,
  Subject,
} from '@studyshare/shared';

import { toPublicUser } from '../users/user.mapper.js';
import type { UserDocument } from '../users/user.model.js';
import type { SheetDocument, SheetFileDocument } from './sheet.model.js';

/** Un fichier pour l'API : jamais son chemin de stockage. */
export function toSheetFile(file: SheetFileDocument): SheetFile {
  return {
    id: file._id.toString(),
    originalName: file.originalName,
    mimeType: file.mimeType as AcceptedMimeType,
    size: file.size,
  };
}

function toSheetBase(sheet: SheetDocument, owner: UserDocument) {
  return {
    id: sheet.id,
    title: sheet.title,
    subject: sheet.subject as Subject,
    level: sheet.level as Level,
    tags: [...sheet.tags],
    owner: toPublicUser(owner),
    visibility: sheet.visibility as SheetVisibility,
    status: sheet.status as SheetStatus,
    archivedByModerator: sheet.archivedByModerator,
    downloadsCount: sheet.downloadsCount,
    publishedAt: sheet.publishedAt?.toISOString() ?? null,
    createdAt: sheet.createdAt.toISOString(),
    updatedAt: sheet.updatedAt.toISOString(),
  };
}

export function toSheet(sheet: SheetDocument, owner: UserDocument): Sheet {
  return {
    ...toSheetBase(sheet, owner),
    description: sheet.description ?? null,
    files: sheet.files.map(toSheetFile),
  };
}

/** Version allégée pour les listes : nombre et types de fichiers, sans description. */
export function toSheetSummary(sheet: SheetDocument, owner: UserDocument): SheetSummary {
  return {
    ...toSheetBase(sheet, owner),
    fileCount: sheet.files.length,
    fileTypes: [...new Set(sheet.files.map((file) => file.mimeType as AcceptedMimeType))],
  };
}
