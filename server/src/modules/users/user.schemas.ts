import { z } from 'zod';

import { BIO_MAX_LENGTH, LEVELS, PROGRAM_MAX_LENGTH } from '@studyshare/shared';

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
