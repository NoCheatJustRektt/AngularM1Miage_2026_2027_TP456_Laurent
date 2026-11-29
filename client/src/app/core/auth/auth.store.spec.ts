import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { firstValueFrom, of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { TEST_TOKEN, TEST_USER } from '../../../testing/fixtures';
import { AuthApi } from './auth.api';
import { AuthStore } from './auth.store';
import { TokenStorage } from './token.storage';

function setup() {
  const authApi = {
    login: vi.fn(() => of({ token: TEST_TOKEN, user: TEST_USER })),
    register: vi.fn(() => of({ token: TEST_TOKEN, user: TEST_USER })),
    me: vi.fn(() => of(TEST_USER)),
  };
  const router = { navigateByUrl: vi.fn(() => Promise.resolve(true)) };
  TestBed.configureTestingModule({
    providers: [
      { provide: AuthApi, useValue: authApi },
      { provide: Router, useValue: router },
    ],
  });
  return {
    store: TestBed.inject(AuthStore),
    tokenStorage: TestBed.inject(TokenStorage),
    authApi,
    router,
  };
}

describe('AuthStore', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('commence sans utilisateur connecté', () => {
    const { store } = setup();

    expect(store.user()).toBeNull();
    expect(store.isAuthenticated()).toBe(false);
  });

  it('à la connexion, enregistre le jeton et l’utilisateur', async () => {
    const { store, tokenStorage } = setup();

    const user = await firstValueFrom(
      store.login({ email: 'lea@example.net', password: 'motdepasse1' }),
    );

    expect(user).toEqual(TEST_USER);
    expect(store.isAuthenticated()).toBe(true);
    expect(tokenStorage.get()).toBe(TEST_TOKEN);
  });

  it('à l’inscription, ouvre directement la session', async () => {
    const { store } = setup();

    await firstValueFrom(
      store.register({ username: 'lea.martin', email: 'lea@example.net', password: 'motdepasse1' }),
    );

    expect(store.user()?.username).toBe('lea.martin');
  });

  it('à la déconnexion, oublie la session et renvoie vers la connexion', async () => {
    const { store, tokenStorage, router } = setup();
    await firstValueFrom(store.login({ email: 'lea@example.net', password: 'motdepasse1' }));

    store.logout();

    expect(store.isAuthenticated()).toBe(false);
    expect(tokenStorage.get()).toBeNull();
    expect(router.navigateByUrl).toHaveBeenCalledWith('/login');
  });

  it('remplace l’utilisateur affiché après une modification du profil', () => {
    const { store } = setup();

    store.updateUser({ ...TEST_USER, program: 'Informatique' });

    expect(store.user()?.program).toBe('Informatique');
  });

  describe('restoreSession', () => {
    it('ne contacte pas le serveur sans jeton enregistré', async () => {
      const { store, authApi } = setup();

      await store.restoreSession();

      expect(authApi.me).not.toHaveBeenCalled();
      expect(store.isAuthenticated()).toBe(false);
    });

    it('recharge l’utilisateur à partir du jeton enregistré, une seule fois', async () => {
      localStorage.setItem('studyshare.token', TEST_TOKEN);
      const { store, authApi } = setup();

      await Promise.all([store.restoreSession(), store.restoreSession()]);

      expect(authApi.me).toHaveBeenCalledTimes(1);
      expect(store.user()).toEqual(TEST_USER);
    });

    it('oublie un jeton refusé par le serveur (401)', async () => {
      localStorage.setItem('studyshare.token', TEST_TOKEN);
      const { store, authApi, tokenStorage } = setup();
      authApi.me.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 401 })));

      await store.restoreSession();

      expect(store.isAuthenticated()).toBe(false);
      expect(tokenStorage.get()).toBeNull();
    });

    it('garde le jeton si le serveur est injoignable', async () => {
      localStorage.setItem('studyshare.token', TEST_TOKEN);
      const { store, authApi, tokenStorage } = setup();
      authApi.me.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 0 })));

      await store.restoreSession();

      expect(store.isAuthenticated()).toBe(false);
      expect(tokenStorage.get()).toBe(TEST_TOKEN);
    });
  });
});
