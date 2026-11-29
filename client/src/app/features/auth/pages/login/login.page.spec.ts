import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';

import { TEST_USER } from '../../../../../testing/fixtures';
import { AuthStore } from '../../../../core/auth/auth.store';
import { LoginPage } from './login.page';

async function createPage(returnUrl?: string) {
  const authStore = { login: vi.fn(() => of(TEST_USER)) };
  await TestBed.configureTestingModule({
    imports: [LoginPage],
    providers: [provideRouter([]), { provide: AuthStore, useValue: authStore }],
  }).compileComponents();

  const fixture = TestBed.createComponent(LoginPage);
  if (returnUrl) fixture.componentRef.setInput('returnUrl', returnUrl);
  await fixture.whenStable();
  const router = TestBed.inject(Router);
  const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
  const element = fixture.nativeElement as HTMLElement;

  async function fillAndSubmit(email: string, password: string) {
    const [emailInput, passwordInput] = Array.from(element.querySelectorAll('input'));
    for (const [input, value] of [
      [emailInput, email],
      [passwordInput, password],
    ] as const) {
      if (!input) throw new Error('Champ introuvable');
      input.value = value;
      input.dispatchEvent(new Event('input'));
    }
    element.querySelector<HTMLButtonElement>('button[type="submit"]')?.click();
    await fixture.whenStable();
  }

  return { fixture, element, authStore, navigate, fillAndSubmit };
}

function apiError(status: number, code: string, message: string) {
  return new HttpErrorResponse({ status, error: { error: { code, message } } });
}

describe('LoginPage', () => {
  it('ne contacte pas le serveur si le formulaire est incomplet', async () => {
    const { element, authStore, fillAndSubmit } = await createPage();

    await fillAndSubmit('', '');

    expect(authStore.login).not.toHaveBeenCalled();
    expect(element.textContent).toContain('Ce champ est obligatoire.');
  });

  it('connecte puis ouvre l’accueil', async () => {
    const { authStore, navigate, fillAndSubmit } = await createPage();

    await fillAndSubmit('lea@example.net', 'motdepasse1');

    expect(authStore.login).toHaveBeenCalledWith({
      email: 'lea@example.net',
      password: 'motdepasse1',
    });
    expect(navigate).toHaveBeenCalledWith('/');
  });

  it('ramène à la page demandée avant la connexion', async () => {
    const { navigate, fillAndSubmit } = await createPage('/profile');

    await fillAndSubmit('lea@example.net', 'motdepasse1');

    expect(navigate).toHaveBeenCalledWith('/profile');
  });

  it('refuse une adresse de retour vers un autre site', async () => {
    const { navigate, fillAndSubmit } = await createPage('//pirate.example');

    await fillAndSubmit('lea@example.net', 'motdepasse1');

    expect(navigate).toHaveBeenCalledWith('/');
  });

  it('affiche le message du serveur pour des identifiants incorrects', async () => {
    const { fixture, element, authStore, fillAndSubmit } = await createPage();
    authStore.login.mockReturnValue(
      throwError(() => apiError(401, 'INVALID_CREDENTIALS', 'E-mail ou mot de passe incorrect.')),
    );

    await fillAndSubmit('lea@example.net', 'mauvais1');
    fixture.detectChanges();

    expect(element.querySelector('[role="alert"]')?.textContent).toContain(
      'E-mail ou mot de passe incorrect.',
    );
  });

  it('affiche un message générique si le serveur ne répond pas', async () => {
    const { fixture, element, authStore, fillAndSubmit } = await createPage();
    authStore.login.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 0 })));

    await fillAndSubmit('lea@example.net', 'motdepasse1');
    fixture.detectChanges();

    expect(element.querySelector('[role="alert"]')?.textContent).toContain(
      'Connexion impossible pour le moment.',
    );
  });

  it('propose un lien vers l’inscription', async () => {
    const { element } = await createPage();

    expect(element.querySelector('a[href="/register"]')?.textContent).toContain('Créer un compte');
  });
});
