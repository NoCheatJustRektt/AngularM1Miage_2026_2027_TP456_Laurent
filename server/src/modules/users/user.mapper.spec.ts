import { describe, expect, it } from 'vitest';

import { createUser } from '../../tests/factories.js';
import { toPublicUser, toUser } from './user.mapper.js';
import { UserModel } from './user.model.js';

describe('user.mapper', () => {
  it('toPublicUser ne révèle ni l’e-mail, ni le rôle, ni le stockage', async () => {
    const { user } = await createUser({ username: 'ines' });

    expect(toPublicUser(user)).toEqual({
      id: user.id,
      username: 'ines',
      program: null,
      level: null,
      bio: null,
    });
  });

  it('toUser ne renvoie pas le hash du mot de passe, même s’il a été chargé', async () => {
    const { user } = await createUser();
    const withHash = await UserModel.findById(user.id).select('+passwordHash');
    if (!withHash) throw new Error('Utilisateur de test introuvable');

    const mapped = toUser(withHash);

    expect(mapped).not.toHaveProperty('passwordHash');
    expect(mapped.createdAt).toBe(withHash.createdAt.toISOString());
  });
});
