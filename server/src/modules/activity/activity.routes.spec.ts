import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';

import { createApp } from '../../app.js';
import {
  authHeader,
  createGroup,
  createSheet,
  createUser,
  makeFriends,
  type TestUser,
} from '../../tests/factories.js';
import { ActivityModel } from './activity.model.js';

// createApp() abonne le fil d'activité aux événements : les activités naissent des vraies routes.
const app = createApp();

let me: TestUser;
let lea: TestUser;
let tom: TestUser;

beforeEach(async () => {
  me = await createUser({ username: 'moi' });
  lea = await createUser({ username: 'lea' });
  tom = await createUser({ username: 'tom' });
  await makeFriends(me.user, lea.user);
});

function feed(as: TestUser = me, query = '') {
  return request(app).get(`/api/activity/feed${query}`).set(authHeader(as.token));
}

function publish(as: TestUser, sheetId: string) {
  return request(app)
    .patch(`/api/sheets/${sheetId}/status`)
    .set(authHeader(as.token))
    .send({ status: 'published' });
}

const typesOf = (items: { type: string }[]) => items.map((item) => item.type);

describe('GET /api/activity/feed : fiches publiées', () => {
  it('montre les fiches publiques publiées par mes amis, pas celles des autres', async () => {
    const leaSheet = await createSheet(lea.user, { title: 'Fiche de Léa', visibility: 'public' });
    const tomSheet = await createSheet(tom.user, { title: 'Fiche de Tom', visibility: 'public' });
    await publish(lea, leaSheet.id);
    await publish(tom, tomSheet.id);

    const response = await feed();

    expect(response.status).toBe(200);
    expect(response.body.total).toBe(1);
    expect(response.body.items[0]).toMatchObject({
      type: 'sheet.published',
      actor: { username: 'lea' },
      sheet: { title: 'Fiche de Léa' },
      targetUser: null,
      group: null,
    });
    expect(JSON.stringify(response.body)).not.toContain('storageKey');
  });

  it('cache une fiche privée d’un ami, sauf si elle est partagée avec moi', async () => {
    const sheet = await createSheet(lea.user, { visibility: 'private' });
    await publish(lea, sheet.id);
    expect((await feed()).body.items).toEqual([]);

    const share = await request(app)
      .post(`/api/sheets/${sheet.id}/shares`)
      .set(authHeader(lea.token))
      .send({ targetType: 'user', targetId: me.user.id });
    expect(typesOf((await feed()).body.items)).toEqual(['sheet.published']);

    await request(app)
      .delete(`/api/sheets/${sheet.id}/shares/${share.body.id}`)
      .set(authHeader(lea.token));
    expect((await feed()).body.items).toEqual([]);
  });

  it('n’affiche qu’une activité par fiche, même après une republication', async () => {
    const sheet = await createSheet(lea.user, { visibility: 'public' });
    await publish(lea, sheet.id);
    await request(app)
      .patch(`/api/sheets/${sheet.id}/status`)
      .set(authHeader(lea.token))
      .send({ status: 'archived' });
    expect((await feed()).body.items).toEqual([]);

    await publish(lea, sheet.id);

    expect((await feed()).body.total).toBe(1);
  });

  it('retire l’activité quand la fiche est supprimée', async () => {
    const sheet = await createSheet(lea.user, { visibility: 'public' });
    await publish(lea, sheet.id);

    await request(app).delete(`/api/sheets/${sheet.id}`).set(authHeader(lea.token));

    expect(await ActivityModel.countDocuments()).toBe(0);
  });
});

describe('GET /api/activity/feed : amis et groupes', () => {
  it('annonce les nouveaux amis de mes amis, et l’oublie s’ils ne le sont plus', async () => {
    const invitation = await request(app)
      .post('/api/friends/requests')
      .set(authHeader(tom.token))
      .send({ userId: lea.user.id });
    await request(app)
      .patch(`/api/friends/requests/${invitation.body.id}`)
      .set(authHeader(lea.token))
      .send({ action: 'accept' });

    const response = await feed();
    expect(response.body.items[0]).toMatchObject({
      type: 'friendship.accepted',
      actor: { username: 'lea' },
      targetUser: { username: 'tom' },
    });

    await request(app).delete(`/api/friends/${tom.user.id}`).set(authHeader(lea.token));
    expect((await feed()).body.items).toEqual([]);
  });

  it('annonce aussi une amitié acceptée par invitation croisée, vue par un ami de l’autre', async () => {
    await makeFriends(me.user, tom.user);
    const ines = await createUser({ username: 'ines' });
    await request(app)
      .post('/api/friends/requests')
      .set(authHeader(ines.token))
      .send({ userId: tom.user.id });

    await request(app)
      .post('/api/friends/requests')
      .set(authHeader(tom.token))
      .send({ userId: ines.user.id });

    expect((await feed()).body.items[0]).toMatchObject({
      type: 'friendship.accepted',
      actor: { username: 'tom' },
      targetUser: { username: 'ines' },
    });
  });

  it('montre un ajout à un groupe seulement si j’en fais partie', async () => {
    await makeFriends(lea.user, tom.user);
    const mine = await createGroup(lea.user, [me.user], 'BDD M1');
    const other = await createGroup(lea.user, [], 'Privé');

    for (const group of [mine, other]) {
      await request(app)
        .post(`/api/groups/${group.id}/members`)
        .set(authHeader(lea.token))
        .send({ userId: tom.user.id });
    }

    const response = await feed();
    expect(response.body.total).toBe(1);
    expect(response.body.items[0]).toMatchObject({
      type: 'group.member_added',
      actor: { username: 'lea' },
      targetUser: { username: 'tom' },
      group: { id: mine.id, name: 'BDD M1' },
    });

    await request(app).delete(`/api/groups/${mine.id}`).set(authHeader(lea.token));
    expect((await feed()).body.items).toEqual([]);
  });
});

describe('GET /api/activity/feed : règles générales', () => {
  it('ne montre pas mes propres activités', async () => {
    const sheet = await createSheet(me.user, { visibility: 'public' });
    await publish(me, sheet.id);

    expect((await feed()).body.items).toEqual([]);
  });

  it('ignore les activités de plus de 90 jours et trie les autres de la plus récente à la plus ancienne', async () => {
    const day = 24 * 60 * 60 * 1000;
    const base = { actor: lea.user._id, type: 'friendship.accepted', targetUser: tom.user._id };
    // Insertion directe : la date de création est fixée à la main.
    await ActivityModel.collection.insertMany([
      { ...base, createdAt: new Date(Date.now() - 91 * day) },
      { ...base, createdAt: new Date(Date.now() - 2 * day) },
      { ...base, createdAt: new Date(Date.now() - 1 * day) },
    ]);

    const response = await feed();

    expect(response.body.total).toBe(2);
    const dates = response.body.items.map((item: { createdAt: string }) => item.createdAt);
    expect(dates).toEqual([...dates].sort().reverse());
  });

  it('pagine le fil', async () => {
    for (let index = 0; index < 3; index += 1) {
      const sheet = await createSheet(lea.user, { visibility: 'public' });
      await publish(lea, sheet.id);
    }

    const response = await feed(me, '?page=2&limit=2');

    expect(response.body).toMatchObject({ page: 2, limit: 2, total: 3 });
    expect(response.body.items).toHaveLength(1);
  });

  it('exige une connexion', async () => {
    expect((await request(app).get('/api/activity/feed')).status).toBe(401);
  });
});
