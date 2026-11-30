import { type HydratedDocument, type InferSchemaType, model, Schema, Types } from 'mongoose';

import { SHARE_TARGET_TYPES } from '@studyshare/shared';

// Voir docs/MODELE_DONNEES.md, collection « shares ».
const shareSchema = new Schema(
  {
    sheet: { type: Types.ObjectId, ref: 'Sheet', required: true },
    sharedBy: { type: Types.ObjectId, ref: 'User', required: true },
    targetType: { type: String, required: true, enum: SHARE_TARGET_TYPES },
    // L'un des deux est renseigné selon targetType, l'autre vaut null : la clé d'unicité reste complète.
    targetUser: { type: Types.ObjectId, ref: 'User', default: null },
    targetGroup: { type: Types.ObjectId, ref: 'Group', default: null },
    // null tant que le partage est actif. Un partage arrêté est gardé (historique).
    revokedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

// Pas deux partages actifs identiques. ($type 'null' : une égalité à null n'est pas
// acceptée dans un index partiel.)
shareSchema.index(
  { sheet: 1, targetType: 1, targetUser: 1, targetGroup: 1 },
  { unique: true, partialFilterExpression: { revokedAt: { $type: 'null' } } },
);
// « Partagées avec moi » et accès aux fiches.
shareSchema.index({ targetUser: 1, revokedAt: 1 });
shareSchema.index({ targetGroup: 1, revokedAt: 1 });

export type ShareDocument = HydratedDocument<InferSchemaType<typeof shareSchema>>;

export const ShareModel = model('Share', shareSchema);
