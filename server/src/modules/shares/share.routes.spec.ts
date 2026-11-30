import request from 'supertest';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { createApp } from '../../app.js';
import {
  authHeader,
  createGroup,
  createSheet,
  createUser,
  makeFriends,
  type TestUser,
} from '../../tests/factories.js';
import type { SheetDocument } from '../sheets/sheet.model.js';
import { ShareModel } from './share.model.js';

const app = createApp();

let lea: TestUser;
let tom: TestUser;
let ines: TestUser;
let sheet: SheetDocument;

beforeAll(async () => {
  // L'index unique partiel (pas deux partages actifs identiques) doit exister.
  await ShareModel.init();
});

beforeEach(async () => {
  lea = await createUser({ username: 'lea' });
  tom = await createUser({ username: 'tom' });
  ines = await createUser({ username: 'ines' });
  await makeFriends(lea.user, tom.user);
  // Une fiche publiée privée de Léa : invisible sans partage.
  sheet = await createSheet(lea.user, {
    title: 'Fiche privée',
    status: 'published',
    visibility: 'private',
  });
});

function share(as: TestUser, targetType: 'user' | 'group', targetId: string, sheetId = sheet.id) {
  return request(app)
    .post(`/api/sheets/${sheetId}/shares`)
    .set(authHeader(as.token))
    .send({ targetType, targetId });
}

function revoke(as: TestUser, shareId: string, sheetId = sheet.id) {
  return request(app).delete(`/api/sheets/${sheetId}/shares/${shareId}`).set(authHeader(as.token));
}

function view(as: TestUser, sheetId = sheet.id) {
  return request(app).get(`/api/sheets/${sheetId}`).set(authHeader(as.token));
}

describe('POST /api/sheets/:sheetId/shares', () => {
  it('partage avec un ami, qui voit alors la fiche', async () => {
    expect((await view(tom)).status).toBe(404);

    const response = await share(lea, 'user', tom.user.id);

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      targetType: 'user',
      target: { id: tom.user.id, username: 'tom' },
    });
    expect((await view(tom)).status).toBe(200);
  });

  it('refuse de partager avec quelqu’un qui n’est pas mon ami, ou avec moi-même (400)', async () => {
    const stranger = await share(lea, 'user', ines.user.id);
    const self = await share(lea, 'user', lea.user.id);

    expect(stranger.status).toBe(400);
    expect(stranger.body.error.code).toBe('NOT_A_FRIEND');
    expect(self.body.error.code).toBe('NOT_A_FRIEND');
  });

  it('refuse un deuxième partage actif identique (409)', async () => {
    await share(lea, 'user', tom.user.id);

    const response = await share(lea, 'user', tom.user.id);

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('ALREADY_SHARED');
  });

  it('partage avec un groupe dont je suis membre : tous ses membres voient la fiche', async () => {
    const group = await createGroup(tom.user, [lea.user, ines.user]);

    const response = await share(lea, 'group', group.id);

    expect(response.body).toMatchObject({
      targetType: 'group',
      target: { id: group.id, name: group.name },
    });
    expect((await view(ines)).status).toBe(200);
  });

  it('refuse un groupe dont je ne suis pas membre (403) ou inconnu (404)', async () => {
    const group = await createGroup(tom.user, [ines.user]);

    const notMember = await share(lea, 'group', group.id);
    const unknown = await share(lea, 'group', '0123456789abcdef01234567');

    expect(notMember.status).toBe(403);
    expect(notMember.body.error.code).toBe('NOT_GROUP_MEMBER');
    expect(unknown.body.error.code).toBe('GROUP_NOT_FOUND');
  });

  it('ne laisse que le propriétaire partager (403 sur une fiche visible, 404 sinon)', async () => {
    const publicSheet = await createSheet(lea.user, { status: 'published', visibility: 'public' });

    expect((await share(tom, 'user', lea.user.id, publicSheet.id)).status).toBe(403);
    expect((await share(tom, 'user', lea.user.id)).status).toBe(404);
  });

  it('refuse un destinataire mal formé ou un champ en plus (400)', async () => {
    const malformed = await share(lea, 'user', 'abc');
    const extra = await request(app)
      .post(`/api/sheets/${sheet.id}/shares`)
      .set(authHeader(lea.token))
      .send({ targetType: 'user', targetId: tom.user.id, sharedBy: tom.user.id });

    expect(malformed.status).toBe(400);
    expect(extra.status).toBe(400);
  });
});

describe('GET et DELETE /api/sheets/:sheetId/shares', () => {
  it('liste les partages actifs de ma fiche', async () => {
    const group = await createGroup(lea.user, [tom.user], 'BDD M1');
    await share(lea, 'user', tom.user.id);
    await share(lea, 'group', group.id);

    const response = await request(app)
      .get(`/api/sheets/${sheet.id}/shares`)
      .set(authHeader(lea.token));

    expect(response.body.map((item: { targetType: string }) => item.targetType).sort()).toEqual([
      'group',
      'user',
    ]);
  });

  it('arrête un partage : l’accès est retiré immédiatement, y compris au téléchargement', async () => {
    const created = await share(lea, 'user', tom.user.id);
    const fileId = sheet.files[0]?._id.toString() ?? '';

    const response = await revoke(lea, created.body.id);

    expect(response.status).toBe(204);
    expect((await view(tom)).status).toBe(404);
    const download = await request(app)
      .get(`/api/sheets/${sheet.id}/files/${fileId}/download`)
      .set(authHeader(tom.token));
    expect(download.status).toBe(404);
    const list = await request(app)
      .get(`/api/sheets/${sheet.id}/shares`)
      .set(authHeader(lea.token));
    expect(list.body).toEqual([]);
    expect(await ShareModel.countDocuments()).toBe(1);
  });

  it('permet de repartager après un arrêt', async () => {
    const created = await share(lea, 'user', tom.user.id);
    await revoke(lea, created.body.id);

    expect((await share(lea, 'user', tom.user.id)).status).toBe(201);
  });

  it('répond 404 pour un partage déjà arrêté ou d’une autre fiche', async () => {
    const created = await share(lea, 'user', tom.user.id);
    const other = await createSheet(lea.user, { status: 'published' });
    await revoke(lea, created.body.id);

    expect((await revoke(lea, created.body.id)).status).toBe(404);
    expect((await revoke(lea, created.body.id, other.id)).body.error.code).toBe('SHARE_NOT_FOUND');
  });

  it('ne laisse pas le destinataire voir ou arrêter les partages', async () => {
    const created = await share(lea, 'user', tom.user.id);

    const list = await request(app)
      .get(`/api/sheets/${sheet.id}/shares`)
      .set(authHeader(tom.token));

    expect(list.status).toBe(403);
    expect((await revoke(tom, created.body.id)).status).toBe(403);
  });
});

describe('règle d’accès avec les partages', () => {
  it('un partage ne rend jamais visible un brouillon ou une fiche archivée', async () => {
    const draft = await createSheet(lea.user, { status: 'draft' });
    const archived = await createSheet(lea.user, { status: 'archived' });
    await share(lea, 'user', tom.user.id, draft.id);
    await share(lea, 'user', tom.user.id, archived.id);

    expect((await view(tom, draft.id)).status).toBe(404);
    expect((await view(tom, archived.id)).status).toBe(404);
  });

  it('un non-membre du groupe ne voit pas la fiche partagée avec le groupe', async () => {
    const group = await createGroup(lea.user, [tom.user]);
    await share(lea, 'group', group.id);

    expect((await view(ines)).status).toBe(404);
  });

  it('retirer un ami arrête les partages directs dans les deux sens', async () => {
    const tomSheet = await createSheet(tom.user, { status: 'published', visibility: 'private' });
    await share(lea, 'user', tom.user.id);
    await share(tom, 'user', lea.user.id, tomSheet.id);

    await request(app).delete(`/api/friends/${tom.user.id}`).set(authHeader(lea.token));

    expect((await view(tom)).status).toBe(404);
    expect((await view(lea, tomSheet.id)).status).toBe(404);
  });

  it('quitter un groupe retire l’accès à ses fiches et arrête mes partages vers lui', async () => {
    const group = await createGroup(ines.user, [lea.user, tom.user]);
    await share(lea, 'group', group.id);
    expect((await view(tom)).status).toBe(200);

    await request(app)
      .delete(`/api/groups/${group.id}/members/${tom.user.id}`)
      .set(authHeader(tom.token));
    expect((await view(tom)).status).toBe(404);

    await request(app)
      .delete(`/api/groups/${group.id}/members/${lea.user.id}`)
      .set(authHeader(lea.token));
    expect(await ShareModel.countDocuments({ revokedAt: null })).toBe(0);
  });

  it('supprimer un groupe arrête les partages vers lui', async () => {
    const group = await createGroup(lea.user, [tom.user]);
    await share(lea, 'group', group.id);

    await request(app).delete(`/api/groups/${group.id}`).set(authHeader(lea.token));

    expect((await view(tom)).status).toBe(404);
  });

  it('supprimer la fiche supprime ses partages', async () => {
    await share(lea, 'user', tom.user.id);

    await request(app).delete(`/api/sheets/${sheet.id}`).set(authHeader(lea.token));

    expect(await ShareModel.countDocuments()).toBe(0);
  });
});
