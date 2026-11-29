import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { BIO_MAX_LENGTH, USER_QUOTA_BYTES } from '@studyshare/shared';

import { createApp } from '../../app.js';
import { authHeader, createSheet, createUser } from '../../tests/factories.js';
import { PDF_BYTES } from '../../tests/fixtures.js';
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
