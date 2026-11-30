import type { Request, RequestHandler } from 'express';
import { fileTypeFromBuffer } from 'file-type';
import multer from 'multer';

import {
  ACCEPTED_MIME_TYPES,
  type AcceptedMimeType,
  MAX_FILE_SIZE_BYTES,
  MAX_FILE_SIZE_MB,
  MAX_FILES_PER_SHEET,
} from '@studyshare/shared';

import { AppError } from '../errors.js';

/** Un fichier reçu, vérifié et prêt à être stocké. */
export interface UploadedFile {
  buffer: Buffer;
  originalName: string;
  mimeType: AcceptedMimeType;
  size: number;
}

const MAX_FILE_NAME_LENGTH = 255;

const multerUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE_BYTES, files: MAX_FILES_PER_SHEET, fieldSize: 10_000 },
  // Les noms de fichiers accentués arrivent en UTF-8.
  defParamCharset: 'utf8',
});

/**
 * Nom d'origine affiché à l'utilisateur, nettoyé : sans chemin, sans caractères de contrôle,
 * 255 caractères au maximum. Il n'est jamais utilisé comme chemin de stockage.
 */
export function sanitizeFileName(name: string): string {
  const baseName = name.split(/[\\/]/).pop() ?? '';
  const cleaned = baseName
    .replace(/[\p{Cc}\p{Cf}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned.slice(-MAX_FILE_NAME_LENGTH) || 'fichier';
}

function isAcceptedMimeType(mimeType: string): mimeType is AcceptedMimeType {
  return (ACCEPTED_MIME_TYPES as readonly string[]).includes(mimeType);
}

function toUploadError(error: unknown): unknown {
  if (!(error instanceof multer.MulterError)) {
    return error;
  }
  switch (error.code) {
    case 'LIMIT_FILE_SIZE':
      return new AppError(
        413,
        'FILE_TOO_LARGE',
        `Chaque fichier doit faire au plus ${MAX_FILE_SIZE_MB} Mo.`,
      );
    case 'LIMIT_FILE_COUNT':
    case 'LIMIT_UNEXPECTED_FILE':
      return new AppError(
        400,
        'TOO_MANY_FILES',
        `${MAX_FILES_PER_SHEET} fichiers au maximum, envoyés dans le champ « files ».`,
      );
    default:
      return new AppError(400, 'INVALID_UPLOAD', "L'envoi des fichiers a échoué.");
  }
}

/** Vérifie le contenu réel de chaque fichier (ses premiers octets), pas son extension. */
async function checkFileContents(files: Express.Multer.File[]): Promise<void> {
  for (const file of files) {
    const detected = await fileTypeFromBuffer(file.buffer);
    file.originalname = sanitizeFileName(file.originalname);
    if (!detected || !isAcceptedMimeType(detected.mime)) {
      throw new AppError(
        415,
        'UNSUPPORTED_FILE_TYPE',
        `« ${file.originalname} » n'est pas un PDF, un PNG ou un JPG.`,
      );
    }
    file.mimetype = detected.mime;
  }
}

/**
 * Reçoit jusqu'à 5 fichiers (champ multipart « files ») en mémoire, 20 Mo au maximum chacun,
 * et refuse tout fichier qui n'est pas réellement un PDF, un PNG ou un JPG.
 * Les autres champs du formulaire sont placés dans req.body.
 */
export function uploadFiles(fieldName = 'files'): RequestHandler {
  const receive = multerUpload.array(fieldName, MAX_FILES_PER_SHEET);
  return (req, res, next) => {
    receive(req, res, (error: unknown) => {
      if (error) {
        next(toUploadError(error));
        return;
      }
      checkFileContents(getMulterFiles(req)).then(() => next(), next);
    });
  };
}

function getMulterFiles(req: Request): Express.Multer.File[] {
  return Array.isArray(req.files) ? req.files : [];
}

/** Les fichiers reçus par uploadFiles, au format attendu par les services. */
export function getUploadedFiles(req: Request): UploadedFile[] {
  return getMulterFiles(req).map((file) => ({
    buffer: file.buffer,
    originalName: file.originalname,
    mimeType: file.mimetype as AcceptedMimeType,
    size: file.size,
  }));
}
