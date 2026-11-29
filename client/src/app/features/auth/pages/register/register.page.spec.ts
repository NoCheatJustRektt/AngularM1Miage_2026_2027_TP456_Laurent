import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';

import { TEST_USER } from '../../../../../testing/fixtures';
import { AuthStore } from '../../../../core/auth/auth.store';
import { RegisterPage } from './register.page';

const VALID_ACCOUNT = {
  username: 'lea.martin',
  email: 'lea@example.net',
  password: 'motdepasse1',
  passwordConfirmation: 'motdepasse1',
};

async function createPage() {
  const authStore = { register: vi.fn(() => of(TEST_USER)) };
  await TestBed.configureTestingModule({
    imports: [RegisterPage],
    providers: [provideRouter([]), { provide: AuthStore, useValue: authStore }],
  }).compileComponents();

  const fixture = TestBed.createComponent(RegisterPage);
  await fixture.whenStable();
  const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
  const element = fixture.nativeElement as HTMLElement;

  async function fillAndSubmit(values: typeof VALID_ACCOUNT) {
    for (const [name, value] of Object.entries(values)) {
      const input = element.querySelector<HTMLInputElement>(`input[formControlName="${name}"]`);
      if (!input) throw new Error(`Champ ${name} introuvable`);
      input.value = value;
      input.dispatchEvent(new Event('input'));
      input.dispatchEvent(new Event('blur'));
    }
    element.querySelector<HTMLButtonElement>('button[type="submit"]')?.click();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  return { element, authStore, navigate, fillAndSubmit };
}

describe('RegisterPage', () => {
  it('crée le compte puis ouvre l’accueil', async () => {
    const { authStore, navigate, fillAndSubmit } = await createPage();

    await fillAndSubmit(VALID_ACCOUNT);

    expect(authStore.register).toHaveBeenCalledWith({
      username: 'lea.martin',
      email: 'lea@example.net',
      password: 'motdepasse1',
    });
    expect(navigate).toHaveBeenCalledWith('/');
  });

  it('signale des mots de passe différents sans contacter le serveur', async () => {
    const { element, authStore, fillAndSubmit } = await createPage();

    await fillAndSubmit({ ...VALID_ACCOUNT, passwordConfirmation: 'autrechose1' });

    expect(authStore.register).not.toHaveBeenCalled();
    expect(element.textContent).toContain('Les mots de passe ne correspondent pas.');
  });

  it('exige une lettre et un chiffre dans le mot de passe', async () => {
    const { element, authStore, fillAndSubmit } = await createPage();

    await fillAndSubmit({
      ...VALID_ACCOUNT,
      password: 'motdepasse',
      passwordConfirmation: 'motdepasse',
    });

    expect(authStore.register).not.toHaveBeenCalled();
    expect(element.textContent).toContain('Au moins une lettre et un chiffre.');
  });

  it("refuse un nom d'utilisateur avec des caractères interdits", async () => {
    const { element, fillAndSubmit } = await createPage();

    await fillAndSubmit({ ...VALID_ACCOUNT, username: 'léa martin' });

    expect(element.textContent).toContain('Lettres, chiffres, « . », « _ » ou « - » uniquement.');
  });

  it("affiche sous le champ concerné un nom d'utilisateur déjà pris", async () => {
    const { element, authStore, fillAndSubmit } = await createPage();
    authStore.register.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 409,
            error: {
              error: { code: 'USERNAME_TAKEN', message: "Ce nom d'utilisateur est déjà pris." },
            },
          }),
      ),
    );

    await fillAndSubmit(VALID_ACCOUNT);

    const usernameField = element.querySelector('mat-form-field');
    expect(usernameField?.textContent).toContain("Ce nom d'utilisateur est déjà pris.");
  });

  it('affiche un message général pour une autre erreur', async () => {
    const { element, authStore, fillAndSubmit } = await createPage();
    authStore.register.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 0 })));

    await fillAndSubmit(VALID_ACCOUNT);

    expect(element.querySelector('[role="alert"]')?.textContent).toContain(
      'Inscription impossible pour le moment.',
    );
  });
});
