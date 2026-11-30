import { type HydratedDocument, type InferSchemaType, model, Schema, Types } from 'mongoose';

import { FRIENDSHIP_STATUSES } from '@studyshare/shared';

/** Clé unique d'une paire d'utilisateurs, quel que soit l'ordre : « idA_idB » trié. */
export function toPairKey(userId: string, otherUserId: string): string {
  return [userId, otherUserId].sort().join('_');
}

// Voir docs/MODELE_DONNEES.md, collection « friendships ».
const friendshipSchema = new Schema(
  {
    requester: { type: Types.ObjectId, ref: 'User', required: true },
    recipient: { type: Types.ObjectId, ref: 'User', required: true },
    // Un seul lien par paire : une invitation croisée réutilise le même document.
    pairKey: { type: String, required: true, unique: true },
    status: { type: String, required: true, enum: FRIENDSHIP_STATUSES, default: 'pending' },
    respondedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

friendshipSchema.index({ recipient: 1, status: 1 });
friendshipSchema.index({ requester: 1, status: 1 });

export type FriendshipDocument = HydratedDocument<InferSchemaType<typeof friendshipSchema>>;

export const FriendshipModel = model('Friendship', friendshipSchema);
