import { type HydratedDocument, type InferSchemaType, model, Schema, Types } from 'mongoose';

import { REPORT_COMMENT_MAX_LENGTH, REPORT_REASONS, REPORT_STATUSES } from '@studyshare/shared';

// Voir docs/MODELE_DONNEES.md, collection « reports ».
const reportSchema = new Schema(
  {
    sheet: { type: Types.ObjectId, ref: 'Sheet', required: true },
    reporter: { type: Types.ObjectId, ref: 'User', required: true },
    reason: { type: String, required: true, enum: REPORT_REASONS },
    comment: { type: String, trim: true, maxlength: REPORT_COMMENT_MAX_LENGTH, default: null },
    status: { type: String, required: true, enum: REPORT_STATUSES, default: 'open' },
    resolvedBy: { type: Types.ObjectId, ref: 'User', default: null },
    resolvedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

// Un seul signalement par personne et par fiche.
reportSchema.index({ sheet: 1, reporter: 1 }, { unique: true });
reportSchema.index({ status: 1, createdAt: 1 });

export type ReportDocument = HydratedDocument<InferSchemaType<typeof reportSchema>>;

export const ReportModel = model('Report', reportSchema);
