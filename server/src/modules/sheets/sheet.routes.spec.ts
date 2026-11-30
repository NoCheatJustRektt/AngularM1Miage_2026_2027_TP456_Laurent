import request from 'supertest';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { MAX_FILES_PER_SHEET, USER_QUOTA_BYTES } from '@studyshare/shared';

import { createApp } from '../../app.js';
import { getStorage } from '../../storage/index.js';
import type { MemoryStorage } from '../../storage/memory.storage.js';
import {
  authHeader,
  createGroup,
  createSheet,
  createUser,
  makeFriends,
  type TestUser,
} from '../../tests/factories.js';
import { FAKE_PDF_BYTES, PDF_BYTES, PNG_BYTES } from '../../tests/fixtures.js';
import { ShareModel } from '../shares/share.model.js';
import { UserModel } from '../users/user.model.js';
import { type SheetDocument, SheetModel } from './sheet.model.js';

const app = createApp();
const storage = getStorage() as MemoryStorage;

let owner: TestUser;
let other: TestUser;

beforeAll(async () => {
  // La recherche plein texte exige que l'index texte soit construit.
  await SheetModel.init();
});

beforeEach(async () => {
  owner = await createUser({ username: 'lea' });
  other = await createUser({ username: 'tom' });
});

function postSheet(token: string) {
  return request(app)
    .post('/api/sheets')
    .set(authHeader(token))
    .field('title', 'Jointures SQL')
    .field('subject', 'computer-science')
    .field('level', 'M1')
    .field('tags', 'sql, Jointures, sql')
    .attach('files', PDF_BYTES, 'cours.pdf');
}

function fileIdOf(sheet: SheetDocument, index = 0): string {
  const file = sheet.files[index];
  if (!file) throw new Error(`La fiche de test n'a pas de fichier n°${index}`);
  return file._id.toString();
}

async function storageUsedBy(user: TestUser): Promise<number> {
  return (await UserModel.findById(user.user.id))?.storageUsed ?? -1;
}

describe('POST /api/sheets', () => {
  it('crée un brouillon privé avec ses fichiers, sans exposer leur chemin de stockage', async () => {
    const response = await postSheet(owner.token);

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      title: 'Jointures SQL',
      subject: 'computer-science',
      level: 'M1',
      tags: ['sql', 'jointures'],
      status: 'draft',
      visibility: 'private',
      description: null,
      publishedAt: null,
      downloadsCount: 0,
      owner: { username: 'lea' },
      files: [{ originalName: 'cours.pdf', mimeType: 'application/pdf', size: PDF_BYTES.length }],
    });
    expect(JSON.stringify(response.body)).not.toContain('storageKey');
  });

  it('range le fichier sous un nom aléatoire et compte sa taille dans le quota', async () => {
    await postSheet(owner.token);

    const [key] = storage.keys();
    expect(key).toMatch(new RegExp(`^users/${owner.user.id}/[0-9a-f-]{36}\\.pdf$`));
    expect(await storageUsedBy(owner)).toBe(PDF_BYTES.length);
  });

  it('accepte plusieurs fichiers de types différents', async () => {
    const response = await postSheet(owner.token).attach('files', PNG_BYTES, 'schema.png');

    expect(response.body.files).toHaveLength(2);
  });

  it('refuse une fiche sans fichier (400 NO_FILE)', async () => {
    const response = await request(app)
      .post('/api/sheets')
      .set(authHeader(owner.token))
      .field('title', 'Sans fichier')
      .field('subject', 'law')
      .field('level', 'L1');

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('NO_FILE');
  });

  it('refuse des informations invalides sans rien stocker', async () => {
    const response = await request(app)
      .post('/api/sheets')
      .set(authHeader(owner.token))
      .field('title', 'A')
      .field('subject', 'astrologie')
      .field('level', 'M1')
      .attach('files', PDF_BYTES, 'cours.pdf');

    expect(response.status).toBe(400);
    expect(response.body.error.details.map((d: { field: string }) => d.field)).toEqual([
      'title',
      'subject',
    ]);
    expect(storage.keys()).toEqual([]);
    expect(await storageUsedBy(owner)).toBe(0);
  });

  it('refuse un faux PDF (415) sans rien stocker', async () => {
    const response = await request(app)
      .post('/api/sheets')
      .set(authHeader(owner.token))
      .field('title', 'Fiche piégée')
      .field('subject', 'law')
      .field('level', 'L1')
      .attach('files', FAKE_PDF_BYTES, 'faux.pdf');

    expect(response.status).toBe(415);
    expect(storage.keys()).toEqual([]);
  });

  it('refuse un champ non prévu, comme le propriétaire ou l’état', async () => {
    const response = await postSheet(owner.token).field('status', 'published');

    expect(response.status).toBe(400);
  });

  it('refuse l’envoi si le quota est atteint (403 QUOTA_EXCEEDED)', async () => {
    await UserModel.updateOne({ _id: owner.user._id }, { storageUsed: USER_QUOTA_BYTES - 10 });

    const response = await postSheet(owner.token);

    expect(response.status).toBe(403);
    expect(response.body.error).toEqual({
      code: 'QUOTA_EXCEEDED',
      message: 'Espace de stockage insuffisant : il vous reste 0,0 Mo.',
    });
    expect(storage.keys()).toEqual([]);
  });

  it('exige une connexion', async () => {
    const response = await request(app).post('/api/sheets').attach('files', PDF_BYTES, 'cours.pdf');

    expect(response.status).toBe(401);
  });
});

describe('GET /api/sheets/:sheetId', () => {
  it('montre au propriétaire son brouillon', async () => {
    const sheet = await createSheet(owner.user);

    const response = await request(app).get(`/api/sheets/${sheet.id}`).set(authHeader(owner.token));

    expect(response.status).toBe(200);
    expect(response.body.id).toBe(sheet.id);
  });

  it('montre à tous une fiche publiée et publique, avec son auteur', async () => {
    const sheet = await createSheet(owner.user, { status: 'published', visibility: 'public' });

    const response = await request(app).get(`/api/sheets/${sheet.id}`).set(authHeader(other.token));

    expect(response.status).toBe(200);
    expect(response.body.owner).toEqual(expect.objectContaining({ username: 'lea' }));
    expect(response.body.owner).not.toHaveProperty('email');
  });

  it.each([
    ['un brouillon', { status: 'draft' as const, visibility: 'public' as const }],
    ['une fiche privée', { status: 'published' as const, visibility: 'private' as const }],
    ['une fiche archivée', { status: 'archived' as const, visibility: 'public' as const }],
  ])('répond 404 à un autre utilisateur pour %s', async (_label, options) => {
    const sheet = await createSheet(owner.user, options);

    const response = await request(app).get(`/api/sheets/${sheet.id}`).set(authHeader(other.token));

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('SHEET_NOT_FOUND');
  });

  it('répond 404 pour une fiche inexistante et 400 pour un identifiant mal formé', async () => {
    const missing = await request(app)
      .get('/api/sheets/0123456789abcdef01234567')
      .set(authHeader(owner.token));
    const malformed = await request(app).get('/api/sheets/abc').set(authHeader(owner.token));

    expect(missing.status).toBe(404);
    expect(malformed.status).toBe(400);
  });
});

describe('GET /api/sheets/mine', () => {
  it('liste mes fiches avec le nombre de fiches par état', async () => {
    await createSheet(owner.user, { title: 'Brouillon' });
    await createSheet(owner.user, { title: 'Publiée', status: 'published' });
    await createSheet(owner.user, { title: 'Signalée', status: 'reported' });
    await createSheet(other.user, { title: 'Pas à moi' });

    const response = await request(app)
      .get('/api/sheets/mine?status=published,reported')
      .set(authHeader(owner.token));

    expect(response.status).toBe(200);
    expect(response.body.items.map((sheet: { title: string }) => sheet.title).sort()).toEqual([
      'Publiée',
      'Signalée',
    ]);
    expect(response.body.total).toBe(2);
    expect(response.body.counts).toEqual({ draft: 1, published: 1, reported: 1, archived: 0 });
    expect(response.body.items[0]).toMatchObject({ fileCount: 1, fileTypes: ['application/pdf'] });
    expect(response.body.items[0]).not.toHaveProperty('files');
  });

  it('pagine les résultats', async () => {
    for (let index = 0; index < 3; index += 1) {
      await createSheet(owner.user);
    }

    const response = await request(app)
      .get('/api/sheets/mine?page=2&limit=2')
      .set(authHeader(owner.token));

    expect(response.body).toMatchObject({ page: 2, limit: 2, total: 3 });
    expect(response.body.items).toHaveLength(1);
  });

  it('refuse un état inconnu', async () => {
    const response = await request(app)
      .get('/api/sheets/mine?status=supprimee')
      .set(authHeader(owner.token));

    expect(response.status).toBe(400);
  });
});

describe('PATCH /api/sheets/:sheetId', () => {
  it('modifie les informations de ma fiche', async () => {
    const sheet = await createSheet(owner.user);

    const response = await request(app)
      .patch(`/api/sheets/${sheet.id}`)
      .set(authHeader(owner.token))
      .send({ title: 'Nouveau titre', visibility: 'public', tags: ['bdd'], description: '' });

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      title: 'Nouveau titre',
      visibility: 'public',
      tags: ['bdd'],
      description: null,
    });
  });

  it('refuse (403) la modification d’une fiche publique d’un autre', async () => {
    const sheet = await createSheet(owner.user, { status: 'published', visibility: 'public' });

    const response = await request(app)
      .patch(`/api/sheets/${sheet.id}`)
      .set(authHeader(other.token))
      .send({ title: 'Piraté' });

    expect(response.status).toBe(403);
  });

  it('refuse (404) la modification d’une fiche privée d’un autre', async () => {
    const sheet = await createSheet(owner.user);

    const response = await request(app)
      .patch(`/api/sheets/${sheet.id}`)
      .set(authHeader(other.token))
      .send({ title: 'Piraté' });

    expect(response.status).toBe(404);
  });

  it('refuse (409) la modification d’une fiche signalée', async () => {
    const sheet = await createSheet(owner.user, { status: 'reported', visibility: 'public' });

    const response = await request(app)
      .patch(`/api/sheets/${sheet.id}`)
      .set(authHeader(owner.token))
      .send({ title: 'Corrigé' });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('SHEET_LOCKED');
  });
});

describe('PATCH /api/sheets/:sheetId/status', () => {
  it('publie un brouillon et enregistre la date de publication', async () => {
    const sheet = await createSheet(owner.user);

    const response = await request(app)
      .patch(`/api/sheets/${sheet.id}/status`)
      .set(authHeader(owner.token))
      .send({ status: 'published' });

    expect(response.status).toBe(200);
    expect(response.body.status).toBe('published');
    expect(response.body.publishedAt).toEqual(expect.any(String));
  });

  it('refuse une transition interdite (409)', async () => {
    const sheet = await createSheet(owner.user);

    const response = await request(app)
      .patch(`/api/sheets/${sheet.id}/status`)
      .set(authHeader(owner.token))
      .send({ status: 'archived' });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('INVALID_TRANSITION');
  });

  it('refuse de republier une fiche archivée par un modérateur', async () => {
    const sheet = await createSheet(owner.user, { status: 'archived', archivedByModerator: true });

    const response = await request(app)
      .patch(`/api/sheets/${sheet.id}/status`)
      .set(authHeader(owner.token))
      .send({ status: 'published' });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('ARCHIVED_BY_MODERATOR');
  });
});

describe('DELETE /api/sheets/:sheetId', () => {
  it('supprime la fiche, ses fichiers, et libère le quota', async () => {
    const sheet = await createSheet(owner.user, { fileCount: 2 });

    const response = await request(app)
      .delete(`/api/sheets/${sheet.id}`)
      .set(authHeader(owner.token));

    expect(response.status).toBe(204);
    expect(await SheetModel.exists({ _id: sheet._id })).toBeNull();
    expect(storage.keys()).toEqual([]);
    expect(await storageUsedBy(owner)).toBe(0);
  });

  it('refuse de supprimer la fiche d’un autre', async () => {
    const sheet = await createSheet(owner.user, { status: 'published', visibility: 'public' });

    const response = await request(app)
      .delete(`/api/sheets/${sheet.id}`)
      .set(authHeader(other.token));

    expect(response.status).toBe(403);
    expect(await SheetModel.exists({ _id: sheet._id })).not.toBeNull();
  });
});

describe('fichiers d’une fiche', () => {
  it('ajoute des fichiers à une fiche', async () => {
    const sheet = await createSheet(owner.user);

    const response = await request(app)
      .post(`/api/sheets/${sheet.id}/files`)
      .set(authHeader(owner.token))
      .attach('files', PNG_BYTES, 'schema.png');

    expect(response.status).toBe(201);
    expect(response.body.files).toHaveLength(2);
    expect(storage.keys()).toHaveLength(2);
  });

  it(`refuse de dépasser ${MAX_FILES_PER_SHEET} fichiers par fiche`, async () => {
    const sheet = await createSheet(owner.user, { fileCount: MAX_FILES_PER_SHEET });

    const response = await request(app)
      .post(`/api/sheets/${sheet.id}/files`)
      .set(authHeader(owner.token))
      .attach('files', PNG_BYTES, 'schema.png');

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('TOO_MANY_FILES');
  });

  it('retire un fichier et libère son espace', async () => {
    const sheet = await createSheet(owner.user, { fileCount: 2 });
    const fileId = fileIdOf(sheet);

    const response = await request(app)
      .delete(`/api/sheets/${sheet.id}/files/${fileId}`)
      .set(authHeader(owner.token));

    expect(response.status).toBe(200);
    expect(response.body.files).toHaveLength(1);
    expect(storage.keys()).toHaveLength(1);
    expect(await storageUsedBy(owner)).toBe(PDF_BYTES.length);
  });

  it('refuse de retirer le dernier fichier (409 LAST_FILE)', async () => {
    const sheet = await createSheet(owner.user);

    const response = await request(app)
      .delete(`/api/sheets/${sheet.id}/files/${fileIdOf(sheet)}`)
      .set(authHeader(owner.token));

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('LAST_FILE');
  });

  it('répond 404 pour un fichier inconnu', async () => {
    const sheet = await createSheet(owner.user, { fileCount: 2 });

    const response = await request(app)
      .delete(`/api/sheets/${sheet.id}/files/0123456789abcdef01234567`)
      .set(authHeader(owner.token));

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('FILE_NOT_FOUND');
  });
});

describe('GET /api/sheets/:sheetId/files/:fileId/download', () => {
  it('donne un lien temporaire qui télécharge le fichier sous son nom d’origine', async () => {
    const sheet = await createSheet(owner.user, { status: 'published', visibility: 'public' });
    const fileId = fileIdOf(sheet);

    const link = await request(app)
      .get(`/api/sheets/${sheet.id}/files/${fileId}/download`)
      .set(authHeader(other.token));
    const file = await request(app).get(link.body.url).buffer(true);

    expect(link.status).toBe(200);
    expect(new Date(link.body.expiresAt).getTime()).toBeGreaterThan(Date.now());
    expect(file.status).toBe(200);
    expect(file.headers['content-type']).toBe('application/pdf');
    expect(file.headers['content-disposition']).toContain('fiche-1.pdf');
    expect(Buffer.from(file.body as Buffer).equals(PDF_BYTES)).toBe(true);
  });

  it('compte le téléchargement d’un autre utilisateur, pas celui du propriétaire', async () => {
    const sheet = await createSheet(owner.user, { status: 'published', visibility: 'public' });
    const url = `/api/sheets/${sheet.id}/files/${fileIdOf(sheet)}/download`;

    await request(app).get(url).set(authHeader(owner.token));
    await request(app).get(url).set(authHeader(other.token));

    expect((await SheetModel.findById(sheet.id))?.downloadsCount).toBe(1);
  });

  it('refuse le lien d’une fiche privée à un autre utilisateur (404)', async () => {
    const sheet = await createSheet(owner.user, { status: 'published', visibility: 'private' });

    const response = await request(app)
      .get(`/api/sheets/${sheet.id}/files/${fileIdOf(sheet)}/download`)
      .set(authHeader(other.token));

    expect(response.status).toBe(404);
  });

  it('refuse un lien modifié (403)', async () => {
    const sheet = await createSheet(owner.user);
    const link = await request(app)
      .get(`/api/sheets/${sheet.id}/files/${fileIdOf(sheet)}/download`)
      .set(authHeader(owner.token));

    const response = await request(app).get(link.body.url.replace('download=', 'download=x'));

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('INVALID_DOWNLOAD_LINK');
  });
});

describe('GET /api/sheets/recent', () => {
  it('renvoie les fiches publiques récentes, sans fichier ni chemin de stockage', async () => {
    await createSheet(other.user, {
      title: 'Fiche publique',
      status: 'published',
      visibility: 'public',
    });
    await createSheet(other.user, {
      title: 'Fiche privée',
      status: 'published',
      visibility: 'private',
    });

    const response = await request(app).get('/api/sheets/recent').set(authHeader(owner.token));

    expect(response.status).toBe(200);
    expect(response.body).toHaveLength(1);
    expect(response.body[0]).toMatchObject({
      title: 'Fiche publique',
      fileCount: 1,
      owner: { username: 'tom' },
    });
    expect(JSON.stringify(response.body)).not.toContain('storageKey');
  });

  it('refuse une limite hors bornes (400)', async () => {
    const response = await request(app)
      .get('/api/sheets/recent?limit=0')
      .set(authHeader(owner.token));

    expect(response.status).toBe(400);
  });

  it('exige une connexion', async () => {
    expect((await request(app).get('/api/sheets/recent')).status).toBe(401);
  });
});

describe('GET /api/sheets/search', () => {
  it('renvoie une page de résultats', async () => {
    await createSheet(other.user, {
      title: 'Jointures SQL',
      status: 'published',
      visibility: 'public',
    });

    const response = await request(app)
      .get('/api/sheets/search?q=jointures&subject=computer-science&sort=relevance')
      .set(authHeader(owner.token));

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      page: 1,
      limit: 20,
      total: 1,
      items: [{ title: 'Jointures SQL' }],
    });
  });

  it('ignore les paramètres vides', async () => {
    const response = await request(app)
      .get('/api/sheets/search?q=&subject=&level=&fileType=&sort=')
      .set(authHeader(owner.token));

    expect(response.status).toBe(200);
  });

  it('refuse un filtre inconnu ou des mots-clés trop longs (400)', async () => {
    const unknownSort = await request(app)
      .get('/api/sheets/search?sort=title')
      .set(authHeader(owner.token));
    const tooLong = await request(app)
      .get(`/api/sheets/search?q=${'a'.repeat(101)}`)
      .set(authHeader(owner.token));

    expect(unknownSort.status).toBe(400);
    expect(tooLong.status).toBe(400);
  });

  it('exige une connexion', async () => {
    expect((await request(app).get('/api/sheets/search')).status).toBe(401);
  });
});

describe('fiches partagées', () => {
  async function shareWith(sheet: SheetDocument, target: TestUser) {
    await ShareModel.create({
      sheet: sheet._id,
      sharedBy: sheet.owner,
      targetType: 'user',
      targetUser: target.user._id,
    });
  }

  it('GET /shared-with-me : fiches publiées partagées avec moi ou mes groupes, sans les miennes', async () => {
    await makeFriends(owner.user, other.user);
    const direct = await createSheet(owner.user, { title: 'Directe', status: 'published' });
    const draft = await createSheet(owner.user, { title: 'Brouillon', status: 'draft' });
    const viaGroup = await createSheet(owner.user, { title: 'Par le groupe', status: 'published' });
    const mine = await createSheet(other.user, { title: 'La mienne', status: 'published' });
    const group = await createGroup(owner.user, [other.user], 'BDD M1');
    await shareWith(direct, other);
    await shareWith(draft, other);
    for (const sheet of [viaGroup, mine]) {
      await ShareModel.create({
        sheet: sheet._id,
        sharedBy: sheet.owner,
        targetType: 'group',
        targetGroup: group._id,
      });
    }

    const response = await request(app)
      .get('/api/sheets/shared-with-me')
      .set(authHeader(other.token));

    expect(response.status).toBe(200);
    expect(response.body.total).toBe(2);
    expect(response.body.items).toEqual([
      expect.objectContaining({
        title: 'Par le groupe',
        sharedBy: expect.objectContaining({ username: 'lea' }),
        sharedVia: { id: group.id, name: 'BDD M1' },
      }),
      expect.objectContaining({ title: 'Directe', sharedVia: 'direct' }),
    ]);
  });

  it('ne compte qu’une fois une fiche partagée directement et par un groupe', async () => {
    const sheet = await createSheet(owner.user, { status: 'published' });
    const group = await createGroup(owner.user, [other.user]);
    await shareWith(sheet, other);
    await ShareModel.create({
      sheet: sheet._id,
      sharedBy: owner.user._id,
      targetType: 'group',
      targetGroup: group._id,
    });

    const response = await request(app)
      .get('/api/sheets/shared-with-me')
      .set(authHeader(other.token));

    expect(response.body.total).toBe(1);
  });

  it('la recherche et le profil montrent une fiche privée partagée avec moi', async () => {
    const sheet = await createSheet(owner.user, {
      title: 'Jointures partagées',
      status: 'published',
      visibility: 'private',
    });
    await shareWith(sheet, other);

    const search = await request(app).get('/api/sheets/search').set(authHeader(other.token));
    const profile = await request(app)
      .get(`/api/users/${owner.user.id}/sheets`)
      .set(authHeader(other.token));

    expect(search.body.items.map((item: { title: string }) => item.title)).toEqual([
      'Jointures partagées',
    ]);
    expect(profile.body.total).toBe(1);
  });
});
