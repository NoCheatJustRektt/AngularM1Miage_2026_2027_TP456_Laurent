import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { describe, expect, it } from 'vitest';

import { env } from '../../config/env.js';
import { AppError } from '../../core/errors.js';
import { createUser } from '../../tests/factories.js';
import { UserModel } from '../users/user.model.js';
import { createToken, login, register, verifyToken } from './auth.service.js';

const NEW_ACCOUNT = { username: 'lea.martin', email: 'lea@example.net', password: 'motdepasse1' };

async function expectAppError(promise: Promise<unknown>, status: number, code: string) {
  await expect(promise).rejects.toSatisfy(
    (error) => error instanceof AppError && error.status === status && error.code === code,
  );
}

describe('register', () => {
  it('crée le compte avec un mot de passe haché, jamais en clair', async () => {
    const { user } = await register(NEW_ACCOUNT);

    const stored = await UserModel.findById(user.id).select('+passwordHash');
    expect(stored?.passwordHash).not.toBe(NEW_ACCOUNT.password);
    expect(await bcrypt.compare(NEW_ACCOUNT.password, stored?.passwordHash ?? '')).toBe(true);
  });

  it('crée un utilisateur simple, sans filière ni stockage utilisé', async () => {
    const { user } = await register(NEW_ACCOUNT);

    expect(user.role).toBe('user');
    expect(user.storageUsed).toBe(0);
    expect(user.program).toBeNull();
  });

  it('renvoie un jeton qui identifie le nouvel utilisateur', async () => {
    const { token, user } = await register(NEW_ACCOUNT);

    expect(verifyToken(token)).toEqual({ userId: user.id, role: 'user' });
  });

  it("refuse un nom d'utilisateur déjà pris", async () => {
    await createUser({ username: 'lea.martin' });

    await expectAppError(register(NEW_ACCOUNT), 409, 'USERNAME_TAKEN');
  });

  it('refuse un e-mail déjà utilisé', async () => {
    await createUser({ email: 'lea@example.net' });

    await expectAppError(register(NEW_ACCOUNT), 409, 'EMAIL_TAKEN');
  });
});

describe('login', () => {
  it('ouvre une session avec le bon mot de passe', async () => {
    const { user, password } = await createUser({ email: 'tom@example.net' });

    const result = await login({ email: 'tom@example.net', password });

    expect(result.user.id).toBe(user.id);
    expect(verifyToken(result.token).userId).toBe(user.id);
  });

  it('refuse un mauvais mot de passe', async () => {
    await createUser({ email: 'tom@example.net' });

    await expectAppError(
      login({ email: 'tom@example.net', password: 'mauvais1' }),
      401,
      'INVALID_CREDENTIALS',
    );
  });

  it('refuse un e-mail inconnu avec la même erreur', async () => {
    await expectAppError(
      login({ email: 'inconnu@example.net', password: 'motdepasse1' }),
      401,
      'INVALID_CREDENTIALS',
    );
  });
});

describe('verifyToken', () => {
  it('renvoie l’identifiant et le rôle contenus dans le jeton', async () => {
    const { user } = await createUser({ role: 'moderator' });

    expect(verifyToken(createToken(user))).toEqual({ userId: user.id, role: 'moderator' });
  });

  it('refuse un jeton modifié', async () => {
    const { token } = await createUser();
    const tampered = `${token.slice(0, -2)}xx`;

    expect(() => verifyToken(tampered)).toThrow(AppError);
  });

  it('refuse un jeton expiré', async () => {
    const { user } = await createUser();
    const expired = jwt.sign({ role: 'user' }, env.JWT_SECRET, {
      subject: user.id,
      expiresIn: -10,
    });

    expect(() => verifyToken(expired)).toThrow(/expirée/);
  });

  it('refuse un jeton signé avec un autre secret', async () => {
    const { user } = await createUser();
    const forged = jwt.sign({ role: 'moderator' }, 'un-autre-secret'.padEnd(40, 'y'), {
      subject: user.id,
    });

    expect(() => verifyToken(forged)).toThrow(AppError);
  });

  it("refuse un jeton qui n'utilise pas l'algorithme HS256", async () => {
    const { user } = await createUser();
    const unsigned = jwt.sign({ role: 'user' }, '', { subject: user.id, algorithm: 'none' });

    expect(() => verifyToken(unsigned)).toThrow(AppError);
  });
});
