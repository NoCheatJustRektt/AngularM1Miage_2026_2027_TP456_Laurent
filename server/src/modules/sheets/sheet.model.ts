import { type HydratedDocument, type InferSchemaType, model, Schema, Types } from 'mongoose';

import {
  ACCEPTED_MIME_TYPES,
  LEVELS,
  MAX_FILE_SIZE_BYTES,
  MAX_FILES_PER_SHEET,
  MAX_TAGS_PER_SHEET,
  MIN_FILES_PER_SHEET,
  SHEET_DESCRIPTION_MAX_LENGTH,
  SHEET_STATUSES,
  SHEET_TITLE_MAX_LENGTH,
  SHEET_TITLE_MIN_LENGTH,
  SHEET_VISIBILITIES,
  SUBJECTS,
} from '@studyshare/shared';

// Voir docs/MODELE_DONNEES.md, collection « sheets ».
const sheetFileSchema = new Schema({
  // Chemin dans le stockage : users/{userId}/{uuid}.{ext}. Jamais renvoyé par l'API.
  storageKey: { type: String, required: true },
  originalName: { type: String, required: true, maxlength: 255 },
  mimeType: { type: String, required: true, enum: ACCEPTED_MIME_TYPES },
  size: { type: Number, required: true, min: 1, max: MAX_FILE_SIZE_BYTES },
});

const sheetSchema = new Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: SHEET_TITLE_MIN_LENGTH,
      maxlength: SHEET_TITLE_MAX_LENGTH,
    },
    description: {
      type: String,
      trim: true,
      maxlength: SHEET_DESCRIPTION_MAX_LENGTH,
      default: null,
    },
    subject: { type: String, required: true, enum: SUBJECTS },
    level: { type: String, required: true, enum: LEVELS },
    tags: {
      type: [String],
      default: [],
      validate: {
        validator: (tags: string[]) => tags.length <= MAX_TAGS_PER_SHEET,
        message: `${MAX_TAGS_PER_SHEET} mots-clés au maximum`,
      },
    },
    owner: { type: Types.ObjectId, ref: 'User', required: true, index: true },
    visibility: { type: String, required: true, enum: SHEET_VISIBILITIES, default: 'private' },
    status: { type: String, required: true, enum: SHEET_STATUSES, default: 'draft' },
    archivedByModerator: { type: Boolean, required: true, default: false },
    files: {
      type: [sheetFileSchema],
      validate: {
        validator: (files: unknown[]) =>
          files.length >= MIN_FILES_PER_SHEET && files.length <= MAX_FILES_PER_SHEET,
        message: `Une fiche contient de ${MIN_FILES_PER_SHEET} à ${MAX_FILES_PER_SHEET} fichiers`,
      },
    },
    downloadsCount: { type: Number, required: true, min: 0, default: 0 },
    publishedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

// Recherche plein texte (étape 3) et listes fréquentes.
sheetSchema.index(
  { title: 'text', tags: 'text', description: 'text' },
  { weights: { title: 10, tags: 5, description: 1 }, default_language: 'french' },
);
sheetSchema.index({ status: 1, visibility: 1, publishedAt: -1 });
sheetSchema.index({ owner: 1, status: 1, updatedAt: -1 });
sheetSchema.index({ subject: 1, level: 1 });

export type SheetDocument = HydratedDocument<InferSchemaType<typeof sheetSchema>>;
export type SheetFileDocument = SheetDocument['files'][number];

export const SheetModel = model('Sheet', sheetSchema);
