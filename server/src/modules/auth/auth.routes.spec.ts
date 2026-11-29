import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { createApp } from '../../app.js';
import { authHeader, createUser } from '../../tests/factories.js';
import { UserModel } from '../users/user.model.js';

const NEW_ACCOUNT = { username: 'Lea.Martin', email: 'LEA@example.net', password: 'motdepasse1' };

describe('POST /api/auth/register', () => {
  it('crée le compte et renvoie 201 avec un jeton et l’utilisateur', async () => {
    const response = await request(createApp()).post('/api/auth/register').send(NEW_ACCOUNT);

    expect(response.status).toBe(201);
    expect(response.body.token).toEqual(expect.any(String));
    expect(response.body.user).toEqual({
      id: expect.any(String),
      username: 'lea.martin',
      email: 'lea@example.net',
      role: 'user',
      program: null,
      level: null,
      bio: null,
      storageUsed: 0,
      createdAt: expect.any(String),
    });
  });

  it('ne renvoie jamais le mot de passe ni son hash', async () => {
    const response = await request(createApp()).post('/api/auth/register').send(NEW_ACCOUNT);

    expect(JSON.stringify(response.body)).not.toMatch(/passwordHash|motdepasse1/);
  });

  it('refuse un mot de passe sans chiffre', async () => {
    const response = await request(createApp())
      .post('/api/auth/register')
      .send({ ...NEW_ACCOUNT, password: 'motdepasse' });

    expect(response.status).toBe(400);
    expect(response.body.error.details).toEqual([
      { field: 'password', message: 'Au moins une lettre et un chiffre' },
    ]);
  });

  it("refuse un nom d'utilisateur avec des caractères interdits", async () => {
    const response = await request(createApp())
      .post('/api/auth/register')
      .send({ ...NEW_ACCOUNT, username: 'léa martin' });

    expect(response.status).toBe(400);
    expect(response.body.error.details[0].field).toBe('username');
  });

  it('refuse un e-mail invalide', async () => {
    const response = await request(createApp())
      .post('/api/auth/register')
      .send({ ...NEW_ACCOUNT, email: 'pas-un-email' });

    expect(response.status).toBe(400);
    expect(response.body.error.details[0].field).toBe('email');
  });

  it('refuse un e-mail déjà utilisé, quelle que soit la casse', async () => {
    await createUser({ email: 'lea@example.net' });

    const response = await request(createApp()).post('/api/auth/register').send(NEW_ACCOUNT);

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('EMAIL_TAKEN');
  });

  it('limite le nombre d’inscriptions par adresse IP', async () => {
    const app = createApp();
    for (let attempt = 0; attempt < 10; attempt += 1) {
      await request(app).post('/api/auth/register').send({});
    }

    const response = await request(app).post('/api/auth/register').send(NEW_ACCOUNT);

    expect(response.status).toBe(429);
    expect(response.body.error.code).toBe('TOO_MANY_REQUESTS');
  });
});

describe('POST /api/auth/login', () => {
  it('connecte avec le bon e-mail et le bon mot de passe', async () => {
    const { user, password } = await createUser({ email: 'tom@example.net' });

    const response = await request(createApp())
      .post('/api/auth/login')
      .send({ email: 'TOM@example.net', password });

    expect(response.status).toBe(200);
    expect(response.body.user.id).toBe(user.id);
    expect(response.body.token).toEqual(expect.any(String));
  });

  it('renvoie le même message pour un mauvais mot de passe et un e-mail inconnu', async () => {
    await createUser({ email: 'tom@example.net' });
    const app = createApp();

    const wrongPassword = await request(app)
      .post('/api/auth/login')
      .send({ email: 'tom@example.net', password: 'mauvais1' });
    const unknownEmail = await request(app)
      .post('/api/auth/login')
      .send({ email: 'inconnu@example.net', password: 'mauvais1' });

    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body).toEqual(unknownEmail.body);
    expect(wrongPassword.body.error).toEqual({
      code: 'INVALID_CREDENTIALS',
      message: 'E-mail ou mot de passe incorrect.',
    });
  });

  it('refuse une requête sans mot de passe', async () => {
    const response = await request(createApp())
      .post('/api/auth/login')
      .send({ email: 'tom@example.net' });

    expect(response.status).toBe(400);
  });

  it('bloque après 10 tentatives (429)', async () => {
    const app = createApp();
    for (let attempt = 0; attempt < 10; attempt += 1) {
      await request(app)
        .post('/api/auth/login')
        .send({ email: 'tom@example.net', password: 'mauvais1' });
    }

    const response = await request(app)
      .post('/api/auth/login')
      .send({ email: 'tom@example.net', password: 'mauvais1' });

    expect(response.status).toBe(429);
    expect(response.body.error.message).toMatch(/15 minutes/);
  });
});

describe('GET /api/auth/me', () => {
  it("renvoie l'utilisateur connecté", async () => {
    const { user, token } = await createUser();

    const response = await request(createApp()).get('/api/auth/me').set(authHeader(token));

    expect(response.status).toBe(200);
    expect(response.body.id).toBe(user.id);
    expect(response.body.email).toBe(user.email);
  });

  it('refuse une requête sans jeton', async () => {
    const response = await request(createApp()).get('/api/auth/me');

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('refuse un en-tête Authorization mal formé', async () => {
    const { token } = await createUser();

    const response = await request(createApp()).get('/api/auth/me').set('Authorization', token);

    expect(response.status).toBe(401);
  });

  it('refuse un jeton invalide', async () => {
    const response = await request(createApp()).get('/api/auth/me').set(authHeader('abc.def.ghi'));

    expect(response.status).toBe(401);
  });

  it("refuse le jeton d'un compte supprimé", async () => {
    const { user, token } = await createUser();
    await UserModel.deleteOne({ _id: user._id });

    const response = await request(createApp()).get('/api/auth/me').set(authHeader(token));

    expect(response.status).toBe(401);
  });
});
