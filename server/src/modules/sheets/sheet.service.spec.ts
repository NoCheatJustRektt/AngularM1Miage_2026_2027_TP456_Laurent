import { afterEach, describe, expect, it, vi } from 'vitest';

import { getStorage } from '../../storage/index.js';
import type { MemoryStorage } from '../../storage/memory.storage.js';
import { createUser } from '../../tests/factories.js';
import { PDF_BYTES, PNG_BYTES } from '../../tests/fixtures.js';
import { UserModel } from '../users/user.model.js';
import { SheetModel } from './sheet.model.js';
import { createSheet } from './sheet.service.js';

const storage = getStorage() as MemoryStorage;

const METADATA = {
  title: 'Fiche SQL',
  description: null,
  subject: 'computer-science',
  level: 'M1',
} as const;
const FILES = [
  {
    buffer: PDF_BYTES,
    originalName: 'cours.pdf',
    mimeType: 'application/pdf',
    size: PDF_BYTES.length,
  },
  { buffer: PNG_BYTES, originalName: 'schema.png', mimeType: 'image/png', size: PNG_BYTES.length },
] as const;

describe('createSheet : aucun fichier orphelin', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("supprime les fichiers envoyés et libère le quota si l'enregistrement échoue", async () => {
    const { user } = await createUser();
    vi.spyOn(SheetModel, 'create').mockRejectedValueOnce(new Error('base indisponible'));

    await expect(createSheet(user, METADATA, [...FILES])).rejects.toThrow('base indisponible');

    expect(storage.keys()).toEqual([]);
    expect((await UserModel.findById(user.id))?.storageUsed).toBe(0);
  });

  it("supprime les fichiers déjà envoyés si l'envoi d'un fichier suivant échoue", async () => {
    const { user } = await createUser();
    const upload = storage.upload.bind(storage);
    vi.spyOn(storage, 'upload')
      .mockImplementationOnce(upload)
      .mockRejectedValueOnce(new Error('stockage indisponible'));

    await expect(createSheet(user, METADATA, [...FILES])).rejects.toThrow('stockage indisponible');

    expect(storage.keys()).toEqual([]);
    expect((await UserModel.findById(user.id))?.storageUsed).toBe(0);
    expect(await SheetModel.countDocuments()).toBe(0);
  });
});
