import { z } from 'zod';

import { SHARE_TARGET_TYPES } from '@studyshare/shared';

const objectIdSchema = z.string().regex(/^[0-9a-f]{24}$/i, 'Identifiant invalide');

export const shareParamsSchema = z.object({ sheetId: objectIdSchema, shareId: objectIdSchema });

export const createShareSchema = z
  .object({ targetType: z.enum(SHARE_TARGET_TYPES), targetId: objectIdSchema })
  .strict();
