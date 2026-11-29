import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { BIO_MAX_LENGTH } from '@studyshare/shared';

import { createApp } from '../../app.js';
import { authHeader, createUser } from '../../tests/factories.js';
import { UserModel } from './user.model.js';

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
