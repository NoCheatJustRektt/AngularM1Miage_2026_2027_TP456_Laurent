import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { routes } from './app.routes';
import { AuthStore } from './core/auth/auth.store';

// La première navigation charge les pages à la demande : plus lent quand toute la suite tourne.
const LAZY_LOADING_TIMEOUT_MS = 15_000;

describe('routes', { timeout: LAZY_LOADING_TIMEOUT_MS }, () => {
  const authStore = {
    isAuthenticated: signal(false),
    user: signal(null),
    restoreSession: vi.fn(() => Promise.resolve()),
  };

  beforeEach(() => {
    authStore.isAuthenticated.set(false);
    TestBed.configureTestingModule({
      providers: [provideRouter(routes), { provide: AuthStore, useValue: authStore }],
    });
  });

  it("renvoie un visiteur de l'accueil vers la page de connexion", async () => {
    const harness = await RouterTestingHarness.create();

    await harness.navigateByUrl('/');

    expect(TestBed.inject(Router).url).toBe('/login?returnUrl=%2F');
    expect(harness.routeNativeElement?.textContent).toContain('Connexion');
  });

  it('affiche la page d’inscription à un visiteur', async () => {
    const harness = await RouterTestingHarness.create();

    await harness.navigateByUrl('/register');

    expect(harness.routeNativeElement?.textContent).toContain('Créer un compte');
  });

  it('renvoie une adresse inconnue vers l’accueil (puis la connexion)', async () => {
    const harness = await RouterTestingHarness.create();

    await harness.navigateByUrl('/page-inexistante');

    expect(TestBed.inject(Router).url).toBe('/login?returnUrl=%2F');
  });

  it('réserve la page Recherche aux utilisateurs connectés, en gardant la recherche demandée', async () => {
    const harness = await RouterTestingHarness.create();

    await harness.navigateByUrl('/search?q=sql');

    expect(TestBed.inject(Router).url).toBe('/login?returnUrl=%2Fsearch%3Fq%3Dsql');
  });
});
