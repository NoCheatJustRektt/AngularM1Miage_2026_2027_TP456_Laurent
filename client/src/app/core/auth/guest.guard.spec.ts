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

import { AuthStore } from './auth.store';
import { guestGuard } from './guest.guard';

async function runGuard(isAuthenticated: boolean) {
  const authStore = {
    isAuthenticated: signal(isAuthenticated),
    restoreSession: vi.fn(() => Promise.resolve()),
  };
  TestBed.configureTestingModule({
    providers: [provideRouter([]), { provide: AuthStore, useValue: authStore }],
  });
  return TestBed.runInInjectionContext(() =>
    guestGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
  );
}

describe('guestGuard', () => {
  it('affiche la page de connexion à un visiteur', async () => {
    expect(await runGuard(false)).toBe(true);
  });

  it("renvoie un utilisateur déjà connecté vers l'accueil", async () => {
    const result = await runGuard(true);

    expect(result).toBeInstanceOf(UrlTree);
    expect(TestBed.inject(Router).serializeUrl(result as UrlTree)).toBe('/');
  });
});
