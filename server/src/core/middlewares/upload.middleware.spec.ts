import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { MAX_FILE_SIZE_BYTES } from '@studyshare/shared';

import { FAKE_PDF_BYTES, JPEG_BYTES, PDF_BYTES, PNG_BYTES } from '../../tests/fixtures.js';
import { errorHandler } from './error-handler.middleware.js';
import { getUploadedFiles, sanitizeFileName, uploadFiles } from './upload.middleware.js';

function createTestApp() {
  const app = express();
  app.post('/upload', uploadFiles(), (req, res) => {
    res.json({
      body: req.body,
      files: getUploadedFiles(req).map(({ originalName, mimeType, size }) => ({
        originalName,
        mimeType,
        size,
      })),
    });
  });
  app.use(errorHandler);
  return app;
}

describe('uploadFiles', () => {
  it('accepte un PDF, un PNG et un JPG en détectant leur type réel', async () => {
    const response = await request(createTestApp())
      .post('/upload')
      .attach('files', PDF_BYTES, 'cours.pdf')
      .attach('files', PNG_BYTES, { filename: 'schema.png', contentType: 'text/plain' })
      .attach('files', JPEG_BYTES, 'photo.jpg');

    expect(response.status).toBe(200);
    expect(response.body.files.map((file: { mimeType: string }) => file.mimeType)).toEqual([
      'application/pdf',
      'image/png',
      'image/jpeg',
    ]);
  });

  it('transmet les autres champs du formulaire', async () => {
    const response = await request(createTestApp())
      .post('/upload')
      .field('title', 'Fiche SQL')
      .attach('files', PDF_BYTES, 'cours.pdf');

    expect(response.body.body).toEqual({ title: 'Fiche SQL' });
  });

  it('conserve les noms de fichiers accentués', async () => {
    const response = await request(createTestApp())
      .post('/upload')
      .attach('files', PDF_BYTES, 'Résumé – séance 2.pdf');

    expect(response.body.files[0].originalName).toBe('Résumé – séance 2.pdf');
  });

  it('refuse un fichier qui se fait passer pour un PDF (415)', async () => {
    const response = await request(createTestApp())
      .post('/upload')
      .attach('files', FAKE_PDF_BYTES, { filename: 'faux.pdf', contentType: 'application/pdf' });

    expect(response.status).toBe(415);
    expect(response.body.error).toEqual({
      code: 'UNSUPPORTED_FILE_TYPE',
      message: "« faux.pdf » n'est pas un PDF, un PNG ou un JPG.",
    });
  });

  it('refuse un fichier de plus de 20 Mo (413)', async () => {
    const tooBig = Buffer.concat([PDF_BYTES, Buffer.alloc(MAX_FILE_SIZE_BYTES)]);

    const response = await request(createTestApp())
      .post('/upload')
      .attach('files', tooBig, 'enorme.pdf');

    expect(response.status).toBe(413);
    expect(response.body.error.code).toBe('FILE_TOO_LARGE');
  });

  it('refuse plus de 5 fichiers (400)', async () => {
    let upload = request(createTestApp()).post('/upload');
    for (let index = 0; index < 6; index += 1) {
      upload = upload.attach('files', PDF_BYTES, `fiche-${index}.pdf`);
    }

    const response = await upload;

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('TOO_MANY_FILES');
  });

  it('refuse un fichier envoyé dans un autre champ que « files »', async () => {
    const response = await request(createTestApp())
      .post('/upload')
      .attach('document', PDF_BYTES, 'cours.pdf');

    expect(response.status).toBe(400);
  });

  it('laisse passer une requête sans fichier', async () => {
    const response = await request(createTestApp()).post('/upload').field('title', 'Sans fichier');

    expect(response.status).toBe(200);
    expect(response.body.files).toEqual([]);
  });
});

describe('sanitizeFileName', () => {
  it.each([
    ['../../etc/passwd', 'passwd'],
    ['C:\\Users\\lea\\cours.pdf', 'cours.pdf'],
    ['  fiche\u0000 \u0007 SQL.pdf ', 'fiche SQL.pdf'],
    ['', 'fichier'],
  ])('« %s » devient « %s »', (name, expected) => {
    expect(sanitizeFileName(name)).toBe(expected);
  });

  it('limite le nom à 255 caractères en gardant l’extension', () => {
    const name = sanitizeFileName(`${'a'.repeat(300)}.pdf`);

    expect(name).toHaveLength(255);
    expect(name.endsWith('.pdf')).toBe(true);
  });
});
