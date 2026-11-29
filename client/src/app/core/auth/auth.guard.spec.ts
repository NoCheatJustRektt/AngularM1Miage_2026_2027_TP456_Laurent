import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  type ActivatedRouteSnapshot,
  provideRouter,
  Router,
  type RouterStateSnapshot,
  UrlTree,
} from '@angular/router';
import { describe, expect, it, vi } from 'vitest';

import { authGuard } from './auth.guard';
import { AuthStore } from './auth.store';

async function runGuard(isAuthenticated: boolean, url = '/profile') {
  const authStore = {
    isAuthenticated: signal(isAuthenticated),
    restoreSession: vi.fn(() => Promise.resolve()),
  };
  TestBed.configureTestingModule({
    providers: [provideRouter([]), { provide: AuthStore, useValue: authStore }],
  });
  const result = await TestBed.runInInjectionContext(() =>
    authGuard({} as ActivatedRouteSnapshot, { url } as RouterStateSnapshot),
  );
  return { result, authStore };
}

describe('authGuard', () => {
  it('attend le rechargement de la session avant de décider', async () => {
    const { authStore } = await runGuard(true);

    expect(authStore.restoreSession).toHaveBeenCalled();
  });

  it('laisse passer un utilisateur connecté', async () => {
    const { result } = await runGuard(true);

    expect(result).toBe(true);
  });

  it('renvoie vers la connexion en mémorisant la page demandée', async () => {
    const { result } = await runGuard(false, '/profile');

    expect(result).toBeInstanceOf(UrlTree);
    expect(TestBed.inject(Router).serializeUrl(result as UrlTree)).toBe(
      '/login?returnUrl=%2Fprofile',
    );
  });
});
