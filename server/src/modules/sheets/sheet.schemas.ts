import { z } from 'zod';

import {
  DEFAULT_PAGE_SIZE,
  FILE_TYPE_FILTERS,
  LEVELS,
  MAX_PAGE_SIZE,
  MAX_TAGS_PER_SHEET,
  RECENT_SHEETS_DEFAULT_LIMIT,
  SEARCH_QUERY_MAX_LENGTH,
  SHEET_DESCRIPTION_MAX_LENGTH,
  SHEET_SORTS,
  SHEET_STATUSES,
  SHEET_TITLE_MAX_LENGTH,
  SHEET_TITLE_MIN_LENGTH,
  SHEET_VISIBILITIES,
  SUBJECTS,
  TAG_MAX_LENGTH,
  TAG_MIN_LENGTH,
} from '@studyshare/shared';

const objectIdSchema = z.string().regex(/^[0-9a-f]{24}$/i, 'Identifiant invalide');

export const sheetParamsSchema = z.object({ sheetId: objectIdSchema });
export const sheetFileParamsSchema = z.object({ sheetId: objectIdSchema, fileId: objectIdSchema });

/**
 * Les mots-clés arrivent en tableau (JSON) ou, depuis un formulaire multipart, en texte :
 * tableau JSON (« ["sql","jointures"] ») ou liste séparée par des virgules.
 */
function parseTags(value: unknown): unknown {
  if (typeof value !== 'string') return value;
  const text = value.trim();
  if (text === '') return [];
  if (text.startsWith('[')) {
    try {
      return JSON.parse(text);
    } catch {
      return value;
    }
  }
  return text.split(',');
}

const tagsSchema = z.preprocess(
  parseTags,
  z
    .array(z.string().trim().toLowerCase().min(TAG_MIN_LENGTH).max(TAG_MAX_LENGTH))
    .max(MAX_TAGS_PER_SHEET)
    .transform((tags) => [...new Set(tags)]),
);

const sheetFields = {
  title: z.string().trim().min(SHEET_TITLE_MIN_LENGTH).max(SHEET_TITLE_MAX_LENGTH),
  description: z
    .string()
    .trim()
    .max(SHEET_DESCRIPTION_MAX_LENGTH)
    .nullable()
    .optional()
    .transform((value) => (value === '' ? null : value)),
  subject: z.enum(SUBJECTS),
  level: z.enum(LEVELS),
  tags: tagsSchema.optional(),
  visibility: z.enum(SHEET_VISIBILITIES).optional(),
};

// .strict() : aucun autre champ (owner, status, downloadsCount…) ne peut être imposé.
export const createSheetSchema = z.object(sheetFields).strict();
export const updateSheetSchema = z.object(sheetFields).partial().strict();

export const changeStatusSchema = z.object({ status: z.enum(SHEET_STATUSES) }).strict();

export const listMySheetsQuerySchema = z.object({
  // Un ou plusieurs états séparés par des virgules : ?status=published,reported
  status: z
    .preprocess(
      (value) => (typeof value === 'string' ? value.split(',') : value),
      z.array(z.enum(SHEET_STATUSES)),
    )
    .optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
});

/** Un paramètre d'adresse vide (« ?subject= ») compte comme absent. */
const optionalParam = <T extends z.ZodType>(schema: T) =>
  z.preprocess((value) => (value === '' ? undefined : value), schema.optional());

export const recentSheetsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(RECENT_SHEETS_DEFAULT_LIMIT),
});

export const searchSheetsQuerySchema = z.object({
  q: optionalParam(z.string().trim().max(SEARCH_QUERY_MAX_LENGTH)).transform(
    (value) => value || undefined,
  ),
  subject: optionalParam(z.enum(SUBJECTS)),
  level: optionalParam(z.enum(LEVELS)),
  fileType: optionalParam(z.enum(FILE_TYPE_FILTERS)),
  sort: optionalParam(z.enum(SHEET_SORTS)),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
});

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
});
