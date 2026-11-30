import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { createApp } from '../app.js';
import { UserModel } from '../modules/users/user.model.js';
import { DEMO_ACCOUNT, ensureDemoAccount } from './demo-account.js';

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
