// Signalements et décisions des modérateurs (voir docs/FONCTIONNALITES.md, « Modération »).
import mongoose from 'mongoose';
import type { z } from 'zod';

import {
  type CreateReportResponse,
  type ModerationDecision,
  type ModerationSheet,
  type Paginated,
  REPORT_THRESHOLD,
  type ReportReason,
  type Sheet,
  type SheetStatus,
} from '@studyshare/shared';

import { AppError, isDuplicateKeyError } from '../../core/errors.js';
import { toSheet } from '../sheets/sheet.mapper.js';
import { SheetModel } from '../sheets/sheet.model.js';
import { isSheetOwner } from '../sheets/sheet.policy.js';
import { findVisibleSheet } from '../sheets/sheet.service.js';
import { assertTransition } from '../sheets/sheet.state.js';
import { summarizeSheets } from '../sheets/sheet-search.service.js';
import { toPublicUser } from '../users/user.mapper.js';
import type { UserDocument } from '../users/user.model.js';
import { findUserById, findUsersByIds } from '../users/user.service.js';
import type { createReportSchema } from './moderation.schemas.js';
import { ReportModel } from './report.model.js';

type CreateReportInput = z.output<typeof createReportSchema>;

const sheetNotFound = () => new AppError(404, 'SHEET_NOT_FOUND', 'Fiche introuvable.');

/**
 * Signale une fiche que je peux voir (pas la mienne, une seule fois). Au 3e signalement ouvert,
 * une fiche publiée passe à l'état « signalée » et rejoint la file de modération.
 */
export async function reportSheet(
  me: UserDocument,
  sheetId: string,
  { reason, comment }: CreateReportInput,
): Promise<CreateReportResponse> {
  const sheet = await findVisibleSheet(me, sheetId);
  if (isSheetOwner(me, sheet)) {
    throw new AppError(
      403,
      'CANNOT_REPORT_OWN_SHEET',
      'Vous ne pouvez pas signaler votre propre fiche.',
    );
  }

  let reportId: string;
  try {
    const report = await ReportModel.create({
      sheet: sheet._id,
      reporter: me._id,
      reason,
      comment,
    });
    reportId = report.id;
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw new AppError(409, 'ALREADY_REPORTED', 'Vous avez déjà signalé cette fiche.');
    }
    throw error;
  }

  const openReports = await ReportModel.countDocuments({ sheet: sheet._id, status: 'open' });
  if (openReports >= REPORT_THRESHOLD) {
    // Changement d'état « système », atomique : seule une fiche encore publiée est concernée.
    await SheetModel.updateOne({ _id: sheet._id, status: 'published' }, { status: 'reported' });
  }
  const updated = await SheetModel.findById(sheet._id);
  return { id: reportId, sheetStatus: (updated?.status ?? sheet.status) as SheetStatus };
}

/** File de modération : fiches signalées, les plus anciennes d'abord, avec leurs signalements ouverts. */
export async function listModerationQueue({
  page,
  limit,
}: {
  page: number;
  limit: number;
}): Promise<Paginated<ModerationSheet>> {
  const filter = { status: 'reported' as const };
  const [sheets, total] = await Promise.all([
    SheetModel.find(filter)
      .sort({ updatedAt: 1, _id: 1 })
      .skip((page - 1) * limit)
      .limit(limit),
    SheetModel.countDocuments(filter),
  ]);
  const sheetIds = sheets.map((sheet) => sheet._id);
  const [summaries, reports] = await Promise.all([
    summarizeSheets(sheetIds),
    // trusted() : opérateur voulu par le code, à ne pas neutraliser par sanitizeFilter (core/db.ts).
    ReportModel.find({ sheet: mongoose.trusted({ $in: sheetIds }), status: 'open' }).sort({
      createdAt: 1,
      _id: 1,
    }),
  ]);
  const reporters = await findUsersByIds(reports.map((report) => report.reporter.toString()));

  const items = sheets.flatMap((sheet): ModerationSheet[] => {
    const summary = summaries.get(sheet.id);
    if (!summary) return [];
    return [
      {
        ...summary,
        reports: reports
          .filter((report) => report.sheet.toString() === sheet.id)
          .flatMap((report) => {
            const reporter = reporters.get(report.reporter.toString());
            return reporter
              ? [
                  {
                    reason: report.reason as ReportReason,
                    comment: report.comment ?? null,
                    reporter: toPublicUser(reporter),
                    createdAt: report.createdAt.toISOString(),
                  },
                ]
              : [];
          }),
      },
    ];
  });
  return { items, page, limit, total };
}

/**
 * Décision d'un modérateur sur une fiche signalée : « restore » la republie et rejette les
 * signalements ; « archive » l'archive (le propriétaire ne pourra pas la republier) et les accepte.
 */
export async function decide(
  moderator: UserDocument,
  sheetId: string,
  decision: ModerationDecision,
): Promise<Sheet> {
  const sheet = await SheetModel.findById(sheetId);
  if (!sheet) {
    throw sheetNotFound();
  }
  const target: SheetStatus = decision === 'restore' ? 'published' : 'archived';
  assertTransition(
    { status: sheet.status as SheetStatus, archivedByModerator: sheet.archivedByModerator },
    target,
    'moderator',
  );

  sheet.status = target;
  if (decision === 'archive') {
    sheet.archivedByModerator = true;
  }
  await sheet.save();
  await ReportModel.updateMany(
    { sheet: sheet._id, status: 'open' },
    {
      status: decision === 'restore' ? 'rejected' : 'accepted',
      resolvedBy: moderator._id,
      resolvedAt: new Date(),
    },
  );

  const owner = await findUserById(sheet.owner.toString());
  if (!owner) {
    throw sheetNotFound();
  }
  return toSheet(sheet, owner);
}

/** Suppression d'une fiche : ses signalements disparaissent avec elle. */
export async function deleteSheetReports(sheetId: string): Promise<void> {
  await ReportModel.deleteMany({ sheet: sheetId });
}
