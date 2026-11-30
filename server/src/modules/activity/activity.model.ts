import { type HydratedDocument, type InferSchemaType, model, Schema, Types } from 'mongoose';

import { ACTIVITY_RETENTION_DAYS, ACTIVITY_TYPES } from '@studyshare/shared';

// Voir docs/MODELE_DONNEES.md, collection « activities ».
const activitySchema = new Schema(
  {
    actor: { type: Types.ObjectId, ref: 'User', required: true },
    type: { type: String, required: true, enum: ACTIVITY_TYPES },
    sheet: { type: Types.ObjectId, ref: 'Sheet', default: null },
    targetUser: { type: Types.ObjectId, ref: 'User', default: null },
    group: { type: Types.ObjectId, ref: 'Group', default: null },
  },
  // Une activité ne change pas : seulement sa date de création.
  { timestamps: { createdAt: true, updatedAt: false } },
);

activitySchema.index({ actor: 1, createdAt: -1 });
// Index TTL : MongoDB supprime les activités de plus de 90 jours.
activitySchema.index(
  { createdAt: 1 },
  { expireAfterSeconds: ACTIVITY_RETENTION_DAYS * 24 * 60 * 60 },
);

export type ActivityDocument = HydratedDocument<InferSchemaType<typeof activitySchema>>;

export const ActivityModel = model('Activity', activitySchema);
