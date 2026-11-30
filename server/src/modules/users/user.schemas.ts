import { z } from 'zod';

import {
  BIO_MAX_LENGTH,
  DEFAULT_PAGE_SIZE,
  LEVELS,
  MAX_PAGE_SIZE,
  PROGRAM_MAX_LENGTH,
  USER_SEARCH_MIN_LENGTH,
  USERNAME_MAX_LENGTH,
} from '@studyshare/shared';

/** Texte facultatif : une chaîne vide (après nettoyage des espaces) efface la valeur. */
function optionalText(maxLength: number) {
  return z
    .string()
    .trim()
    .max(maxLength)
    .nullable()
    .optional()
    .transform((value) => (value === '' ? null : value));
}

// .strict() : tout champ non prévu (role, email, storageUsed…) est refusé.
export const updateProfileSchema = z
  .object({
    program: optionalText(PROGRAM_MAX_LENGTH),
    level: z.enum(LEVELS).nullable().optional(),
    bio: optionalText(BIO_MAX_LENGTH),
  })
  .strict();

export const userParamsSchema = z.object({
  userId: z.string().regex(/^[0-9a-f]{24}$/i, 'Identifiant invalide'),
});

export const searchUsersQuerySchema = z.object({
  q: z.string().trim().min(USER_SEARCH_MIN_LENGTH).max(USERNAME_MAX_LENGTH),
});

export const listUserSheetsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
});
