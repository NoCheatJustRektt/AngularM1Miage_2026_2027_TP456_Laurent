import { type HydratedDocument, type InferSchemaType, model, Schema } from 'mongoose';

import {
  BIO_MAX_LENGTH,
  LEVELS,
  PROGRAM_MAX_LENGTH,
  USER_ROLES,
  USERNAME_MAX_LENGTH,
  USERNAME_MIN_LENGTH,
  USERNAME_PATTERN,
} from '@studyshare/shared';

// Voir docs/MODELE_DONNEES.md, collection « users ».
const userSchema = new Schema(
  {
    username: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      minlength: USERNAME_MIN_LENGTH,
      maxlength: USERNAME_MAX_LENGTH,
      match: USERNAME_PATTERN,
    },
    email: { type: String, required: true, unique: true, trim: true, lowercase: true },
    // Jamais renvoyé par défaut : il faut le demander explicitement avec select('+passwordHash').
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: USER_ROLES, required: true, default: 'user' },
    program: { type: String, trim: true, maxlength: PROGRAM_MAX_LENGTH, default: null },
    level: { type: String, enum: [...LEVELS, null], default: null },
    bio: { type: String, trim: true, maxlength: BIO_MAX_LENGTH, default: null },
    storageUsed: { type: Number, required: true, min: 0, default: 0 },
  },
  { timestamps: true },
);

export type UserDocument = HydratedDocument<InferSchemaType<typeof userSchema>>;

export const UserModel = model('User', userSchema);
