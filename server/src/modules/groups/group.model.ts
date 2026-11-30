import { type HydratedDocument, type InferSchemaType, model, Schema, Types } from 'mongoose';

import {
  GROUP_DESCRIPTION_MAX_LENGTH,
  GROUP_MAX_MEMBERS,
  GROUP_NAME_MAX_LENGTH,
  GROUP_NAME_MIN_LENGTH,
} from '@studyshare/shared';

// Voir docs/MODELE_DONNEES.md, collection « groups ».
const groupSchema = new Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: GROUP_NAME_MIN_LENGTH,
      maxlength: GROUP_NAME_MAX_LENGTH,
    },
    description: {
      type: String,
      trim: true,
      maxlength: GROUP_DESCRIPTION_MAX_LENGTH,
      default: null,
    },
    owner: { type: Types.ObjectId, ref: 'User', required: true },
    // Contient toujours le créateur.
    members: {
      type: [{ type: Types.ObjectId, ref: 'User' }],
      validate: {
        validator: (members: unknown[]) =>
          members.length >= 1 && members.length <= GROUP_MAX_MEMBERS,
        message: `Un groupe compte de 1 à ${GROUP_MAX_MEMBERS} membres`,
      },
    },
  },
  { timestamps: true },
);

// « Mes groupes » : les groupes dont je suis membre.
groupSchema.index({ members: 1 });

export type GroupDocument = HydratedDocument<InferSchemaType<typeof groupSchema>>;

export const GroupModel = model('Group', groupSchema);
