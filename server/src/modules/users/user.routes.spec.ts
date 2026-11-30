import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { BIO_MAX_LENGTH, USER_QUOTA_BYTES } from '@studyshare/shared';

import { createApp } from '../../app.js';
import { authHeader, createSheet, createUser, type TestUser } from '../../tests/factories.js';
import { PDF_BYTES } from '../../tests/fixtures.js';
import { FriendshipModel, toPairKey } from '../friends/friendship.model.js';
import { UserModel } from './user.model.js';
import { releaseStorage, reserveStorage } from './user.service.js';

describe('GET /api/users/me/quota', () => {
  it("renvoie l'espace utilisé par mes fichiers et la limite", async () => {
    const { user, token } = await createUser();
    await createSheet(user, { fileCount: 2 });

    const response = await request(createApp()).get('/api/users/me/quota').set(authHeader(token));

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ used: 2 * PDF_BYTES.length, limit: USER_QUOTA_BYTES });
  });

  it('exige une connexion', async () => {
    expect((await request(createApp()).get('/api/users/me/quota')).status).toBe(401);
  });
});

describe('réservation du quota', () => {
  it('refuse deux réservations simultanées qui dépasseraient le quota', async () => {
    const { user } = await createUser();
    const half = USER_QUOTA_BYTES / 2 + 1;

    const results = await Promise.allSettled([
      reserveStorage(user.id, half),
      reserveStorage(user.id, half),
    ]);

    expect(results.filter((result) => result.status === 'rejected')).toHaveLength(1);
    expect((await UserModel.findById(user.id))?.storageUsed).toBe(half);
  });

  it('ne descend jamais sous zéro en libérant de l’espace', async () => {
    const { user } = await createUser();
    await reserveStorage(user.id, 100);

    await releaseStorage(user.id, 500);

    expect((await UserModel.findById(user.id))?.storageUsed).toBe(0);
  });
});

describe('PATCH /api/users/me', () => {
  it('met à jour la filière, le niveau et la présentation', async () => {
    const { user, token } = await createUser();

    const response = await request(createApp())
      .patch('/api/users/me')
      .set(authHeader(token))
      .send({ program: ' MIAGE ', level: 'M1', bio: 'Fan de bases de données' });

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      program: 'MIAGE',
      level: 'M1',
      bio: 'Fan de bases de données',
    });
    const stored = await UserModel.findById(user.id);
    expect(stored?.level).toBe('M1');
  });

  it('ne modifie que les champs envoyés', async () => {
    const { token } = await createUser();
    const app = createApp();
    await request(app).patch('/api/users/me').set(authHeader(token)).send({ program: 'MIAGE' });

    const response = await request(app)
      .patch('/api/users/me')
      .set(authHeader(token))
      .send({ level: 'L3' });

    expect(response.body).toMatchObject({ program: 'MIAGE', level: 'L3' });
  });

  it('efface une valeur avec une chaîne vide ou null', async () => {
    const { token } = await createUser();
    const app = createApp();
    await request(app)
      .patch('/api/users/me')
      .set(authHeader(token))
      .send({ program: 'MIAGE', level: 'M1' });

    const response = await request(app)
      .patch('/api/users/me')
      .set(authHeader(token))
      .send({ program: '', level: null });

    expect(response.body).toMatchObject({ program: null, level: null });
  });

  it('refuse de modifier le rôle ou l’e-mail', async () => {
    const { user, token } = await createUser();

    const response = await request(createApp())
      .patch('/api/users/me')
      .set(authHeader(token))
      .send({ role: 'moderator', email: 'pirate@example.net' });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    const stored = await UserModel.findById(user.id);
    expect(stored?.role).toBe('user');
  });

  it('refuse un niveau inconnu', async () => {
    const { token } = await createUser();

    const response = await request(createApp())
      .patch('/api/users/me')
      .set(authHeader(token))
      .send({ level: 'Doctorat' });

    expect(response.status).toBe(400);
    expect(response.body.error.details[0].field).toBe('level');
  });

  it('refuse une présentation trop longue', async () => {
    const { token } = await createUser();

    const response = await request(createApp())
      .patch('/api/users/me')
      .set(authHeader(token))
      .send({ bio: 'a'.repeat(BIO_MAX_LENGTH + 1) });

    expect(response.status).toBe(400);
  });

  it('exige une connexion', async () => {
    const response = await request(createApp()).patch('/api/users/me').send({ level: 'M1' });

    expect(response.status).toBe(401);
  });
});

describe('annuaire des utilisateurs', () => {
  async function befriend(a: TestUser, b: TestUser, status: 'pending' | 'accepted') {
    await FriendshipModel.create({
      requester: a.user._id,
      recipient: b.user._id,
      pairKey: toPairKey(a.user.id, b.user.id),
      status,
    });
  }

  describe('GET /api/users/search', () => {
    it('cherche dans les noms, sans moi, avec notre lien', async () => {
      const lea = await createUser({ username: 'lea' });
      const leon = await createUser({ username: 'leon' });
      const leana = await createUser({ username: 'leana' });
      const paulette = await createUser({ username: 'paulette' });
      await createUser({ username: 'tom' });
      await befriend(lea, leon, 'accepted');
      await befriend(lea, leana, 'pending');
      await befriend(paulette, lea, 'pending');

      const response = await request(createApp())
        .get('/api/users/search?q=LE')
        .set(authHeader(lea.token));

      expect(response.status).toBe(200);
      expect(
        response.body.map((user: { username: string; relation: string }) => [
          user.username,
          user.relation,
        ]),
      ).toEqual([
        ['leana', 'request_sent'],
        ['leon', 'friend'],
        ['paulette', 'request_received'],
      ]);
      expect(JSON.stringify(response.body)).not.toContain('email');
    });

    it('traite les caractères spéciaux comme du texte', async () => {
      const lea = await createUser({ username: 'lea' });
      await createUser({ username: 'tom' });

      const response = await request(createApp())
        .get(`/api/users/search?q=${encodeURIComponent('.*')}`)
        .set(authHeader(lea.token));

      expect(response.body).toEqual([]);
    });

    it('exige au moins 2 caractères (400) et une connexion', async () => {
      const { token } = await createUser();

      expect(
        (await request(createApp()).get('/api/users/search?q=a').set(authHeader(token))).status,
      ).toBe(400);
      expect((await request(createApp()).get('/api/users/search?q=lea')).status).toBe(401);
    });
  });

  describe('GET /api/users/:userId', () => {
    it('renvoie le profil public, notre lien et le nombre de fiches publiques', async () => {
      const lea = await createUser({ username: 'lea' });
      const tom = await createUser({ username: 'tom' });
      await createSheet(tom.user, { status: 'published', visibility: 'public' });
      await createSheet(tom.user, { status: 'published', visibility: 'private' });
      await createSheet(tom.user, { status: 'draft', visibility: 'public' });
      await befriend(tom, lea, 'accepted');

      const response = await request(createApp())
        .get(`/api/users/${tom.user.id}`)
        .set(authHeader(lea.token));

      expect(response.body).toEqual({
        id: tom.user.id,
        username: 'tom',
        program: null,
        level: null,
        bio: null,
        relation: 'friend',
        publicSheetsCount: 1,
      });
    });

    it('indique « self » sur mon propre profil', async () => {
      const lea = await createUser();

      const response = await request(createApp())
        .get(`/api/users/${lea.user.id}`)
        .set(authHeader(lea.token));

      expect(response.body.relation).toBe('self');
    });

    it('répond 404 pour un utilisateur inconnu et 400 pour un identifiant mal formé', async () => {
      const { token } = await createUser();

      const unknown = await request(createApp())
        .get('/api/users/0123456789abcdef01234567')
        .set(authHeader(token));
      const malformed = await request(createApp()).get('/api/users/abc').set(authHeader(token));

      expect(unknown.status).toBe(404);
      expect(unknown.body.error.code).toBe('USER_NOT_FOUND');
      expect(malformed.status).toBe(400);
    });
  });

  describe('GET /api/users/:userId/sheets', () => {
    it('liste seulement les fiches de cet utilisateur que je peux voir', async () => {
      const lea = await createUser();
      const tom = await createUser();
      await createSheet(tom.user, { title: 'Publique', status: 'published', visibility: 'public' });
      await createSheet(tom.user, { title: 'Privée', status: 'published', visibility: 'private' });
      await createSheet(tom.user, { title: 'Brouillon', status: 'draft', visibility: 'public' });
      await createSheet(lea.user, { title: 'À Léa', status: 'published', visibility: 'public' });

      const response = await request(createApp())
        .get(`/api/users/${tom.user.id}/sheets`)
        .set(authHeader(lea.token));

      expect(response.body).toMatchObject({ page: 1, total: 1, items: [{ title: 'Publique' }] });
    });

    it('montre aussi mes fiches publiées privées sur mon propre profil', async () => {
      const lea = await createUser();
      await createSheet(lea.user, {
        title: 'Ma privée',
        status: 'published',
        visibility: 'private',
      });
      await createSheet(lea.user, { title: 'Mon brouillon', status: 'draft' });

      const response = await request(createApp())
        .get(`/api/users/${lea.user.id}/sheets`)
        .set(authHeader(lea.token));

      expect(response.body.items.map((sheet: { title: string }) => sheet.title)).toEqual([
        'Ma privée',
      ]);
    });

    it('répond 404 pour un utilisateur inconnu', async () => {
      const { token } = await createUser();

      const response = await request(createApp())
        .get('/api/users/0123456789abcdef01234567/sheets')
        .set(authHeader(token));

      expect(response.status).toBe(404);
    });
  });
});
