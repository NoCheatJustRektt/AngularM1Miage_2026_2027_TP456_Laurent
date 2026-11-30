import { z } from 'zod';

import {
  DEFAULT_PAGE_SIZE,
  GROUP_DESCRIPTION_MAX_LENGTH,
  GROUP_NAME_MAX_LENGTH,
  GROUP_NAME_MIN_LENGTH,
  MAX_PAGE_SIZE,
} from '@studyshare/shared';

const objectIdSchema = z.string().regex(/^[0-9a-f]{24}$/i, 'Identifiant invalide');

export const groupParamsSchema = z.object({ groupId: objectIdSchema });
export const groupMemberParamsSchema = z.object({
  groupId: objectIdSchema,
  userId: objectIdSchema,
});

const groupFields = {
  name: z.string().trim().min(GROUP_NAME_MIN_LENGTH).max(GROUP_NAME_MAX_LENGTH),
  description: z
    .string()
    .trim()
    .max(GROUP_DESCRIPTION_MAX_LENGTH)
    .nullable()
    .optional()
    .transform((value) => (value === '' ? null : value)),
};

// .strict() : ni le créateur ni les membres ne passent par ces routes.
export const createGroupSchema = z.object(groupFields).strict();
export const updateGroupSchema = z.object(groupFields).partial().strict();

export const addMemberSchema = z.object({ userId: objectIdSchema }).strict();

export const listGroupSheetsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
});
