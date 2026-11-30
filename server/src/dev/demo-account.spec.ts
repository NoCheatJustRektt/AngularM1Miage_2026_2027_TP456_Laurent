import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { createApp } from '../app.js';
import { UserModel } from '../modules/users/user.model.js';
import { grantModeratorRole } from '../modules/users/user.service.js';
import {
  DEMO_ACCOUNT,
  DEMO_MODERATOR,
  ensureDemoAccount,
  ensureDemoModerator,
} from './demo-account.js';

describe('ensureDemoAccount', () => {
  it('crée le compte de démonstration, qui peut se connecter', async () => {
    expect(await ensureDemoAccount()).toBe('created');

    const response = await request(createApp())
      .post('/api/auth/login')
      .send({ email: DEMO_ACCOUNT.email, password: DEMO_ACCOUNT.password });

    expect(response.status).toBe(200);
    expect(response.body.user).toMatchObject({
      username: 'demo.etudiant',
      role: 'user',
      program: 'MIAGE',
      level: 'M1',
    });
  });

  it('ne crée pas de doublon s’il existe déjà', async () => {
    await ensureDemoAccount();

    expect(await ensureDemoAccount()).toBe('existing');
    expect(await UserModel.countDocuments({ email: DEMO_ACCOUNT.email })).toBe(1);
  });

  it('enregistre le mot de passe haché, jamais en clair', async () => {
    await ensureDemoAccount();

    const user = await UserModel.findOne({ email: DEMO_ACCOUNT.email }).select('+passwordHash');

    expect(user?.passwordHash).toMatch(/^\$2[aby]\$/);
    expect(user?.passwordHash).not.toContain(DEMO_ACCOUNT.password);
  });
});

describe('ensureDemoModerator', () => {
  it('crée un compte modérateur qui accède à la file de modération', async () => {
    expect(await ensureDemoModerator()).toBe('created');
    expect(await ensureDemoModerator()).toBe('existing');

    const login = await request(createApp())
      .post('/api/auth/login')
      .send({ email: DEMO_MODERATOR.email, password: DEMO_MODERATOR.password });
    const queue = await request(createApp())
      .get('/api/moderation/sheets')
      .set({ Authorization: `Bearer ${login.body.token}` });

    expect(login.body.user.role).toBe('moderator');
    expect(queue.status).toBe(200);
  });
});

describe('grantModeratorRole', () => {
  it('donne le rôle modérateur, quelle que soit la casse de l’e-mail', async () => {
    await ensureDemoAccount();

    const user = await grantModeratorRole('  DEMO@studyshare.test ');

    expect(user.role).toBe('moderator');
  });

  it('répond 404 pour un e-mail inconnu', async () => {
    await expect(grantModeratorRole('personne@example.test')).rejects.toMatchObject({
      status: 404,
      code: 'USER_NOT_FOUND',
    });
  });
});
