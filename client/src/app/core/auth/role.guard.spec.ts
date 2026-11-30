import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  type ActivatedRouteSnapshot,
  provideRouter,
  type RouterStateSnapshot,
  UrlTree,
} from '@angular/router';
import { describe, expect, it, vi } from 'vitest';

import type { User } from '@studyshare/shared';

import { TEST_USER } from '../../../testing/fixtures';
import { AuthStore } from './auth.store';
import { roleGuard } from './role.guard';

async function runGuard(user: User | null) {
  const authStore = { user: signal(user), restoreSession: vi.fn(() => Promise.resolve()) };
  TestBed.configureTestingModule({
    providers: [provideRouter([]), { provide: AuthStore, useValue: authStore }],
  });
  const result = await TestBed.runInInjectionContext(() =>
    roleGuard('moderator')({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
  );
  return { result, authStore };
}

describe('roleGuard', () => {
  it('laisse passer un modérateur, après le rechargement de la session', async () => {
    const { result, authStore } = await runGuard({ ...TEST_USER, role: 'moderator' });

    expect(authStore.restoreSession).toHaveBeenCalled();
    expect(result).toBe(true);
  });

  it('renvoie un simple utilisateur vers l’accueil', async () => {
    const { result } = await runGuard(TEST_USER);

    expect(result).toBeInstanceOf(UrlTree);
    expect(String(result)).toBe('/');
  });
});
