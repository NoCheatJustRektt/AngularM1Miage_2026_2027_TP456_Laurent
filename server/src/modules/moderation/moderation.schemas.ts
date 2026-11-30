import { z } from 'zod';

import {
  MODERATION_DECISIONS,
  REPORT_COMMENT_MAX_LENGTH,
  REPORT_REASONS,
} from '@studyshare/shared';

export const createReportSchema = z
  .object({
    reason: z.enum(REPORT_REASONS),
    comment: z
      .string()
      .trim()
      .max(REPORT_COMMENT_MAX_LENGTH)
      .nullable()
      .optional()
      .transform((value) => (value ? value : null)),
  })
  .strict();

export const moderationDecisionSchema = z
  .object({ decision: z.enum(MODERATION_DECISIONS) })
  .strict();
