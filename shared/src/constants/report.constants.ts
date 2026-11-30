// Signalements et modération (voir docs/MODELE_DONNEES.md, collection « reports »).

export const REPORT_REASONS = ['inappropriate', 'copyright', 'spam', 'other'] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

export const REPORT_STATUSES = ['open', 'accepted', 'rejected'] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

export const REPORT_COMMENT_MAX_LENGTH = 500;

/** Décisions d'un modérateur sur une fiche signalée. */
export const MODERATION_DECISIONS = ['restore', 'archive'] as const;
export type ModerationDecision = (typeof MODERATION_DECISIONS)[number];
