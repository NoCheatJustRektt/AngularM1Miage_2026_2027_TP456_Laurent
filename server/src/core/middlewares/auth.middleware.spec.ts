import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { authHeader, createUser } from '../../tests/factories.js';
import { getAuthenticatedUser, requireAuth, requireRole } from './auth.middleware.js';
import { errorHandler } from './error-handler.middleware.js';

function createTestApp() {
  const app = express();
  app.get('/private', requireAuth, (req, res) => {
    res.json({ username: getAuthenticatedUser(req).username });
  });
  app.get('/moderation', requireAuth, requireRole('moderator'), (_req, res) => {
    res.json({ ok: true });
  });
  app.get('/forgotten-guard', (req, res) => {
    res.json(getAuthenticatedUser(req));
  });
  app.use(errorHandler);
  return app;
}

describe('requireAuth', () => {
  it("donne accès à la route et à l'utilisateur connecté", async () => {
    const { token } = await createUser({ username: 'ines' });

    const response = await request(createTestApp()).get('/private').set(authHeader(token));

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ username: 'ines' });
  });

  it('accepte le mot « bearer » en minuscules', async () => {
    const { token } = await createUser();

    const response = await request(createTestApp())
      .get('/private')
      .set('Authorization', `bearer ${token}`);

    expect(response.status).toBe(200);
  });

  it('refuse une requête sans jeton', async () => {
    const response = await request(createTestApp()).get('/private');

    expect(response.status).toBe(401);
    expect(response.body.error.message).toBe('Connexion requise.');
  });
});

describe('requireRole', () => {
  it('refuse un utilisateur qui n’a pas le rôle demandé (403)', async () => {
    const { token } = await createUser({ role: 'user' });

    const response = await request(createTestApp()).get('/moderation').set(authHeader(token));

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('FORBIDDEN');
  });

  it('laisse passer un utilisateur qui a le rôle demandé', async () => {
    const { token } = await createUser({ role: 'moderator' });

    const response = await request(createTestApp()).get('/moderation').set(authHeader(token));

    expect(response.status).toBe(200);
  });
});

describe('getAuthenticatedUser', () => {
  it('refuse (401) une route où requireAuth aurait été oublié', async () => {
    const response = await request(createTestApp()).get('/forgotten-guard');

    expect(response.status).toBe(401);
  });
});
