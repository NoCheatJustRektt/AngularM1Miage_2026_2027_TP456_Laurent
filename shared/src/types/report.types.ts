// Signalements et file de modération (voir docs/APIs.md, « Modération »).
import type { ModerationDecision, ReportReason } from '../constants/report.constants.js';
import type { SheetStatus } from '../constants/sheet.constants.js';
import type { SheetSummary } from './sheet.types.js';
import type { PublicUser } from './user.types.js';

export interface CreateReportRequest {
  reason: ReportReason;
  comment?: string | null;
}

/** `sheetStatus` vaut `reported` si ce signalement a fait passer la fiche en modération. */
export interface CreateReportResponse {
  id: string;
  sheetStatus: SheetStatus;
}

/** Un signalement ouvert, tel que le voit un modérateur. */
export interface SheetReport {
  reason: ReportReason;
  comment: string | null;
  reporter: PublicUser;
  createdAt: string;
}

/** Une fiche de la file de modération, avec ses signalements ouverts. */
export interface ModerationSheet extends SheetSummary {
  reports: SheetReport[];
}

export interface ModerationDecisionRequest {
  decision: ModerationDecision;
}
