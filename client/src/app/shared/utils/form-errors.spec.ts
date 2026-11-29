import { FormControl, FormGroup, Validators } from '@angular/forms';
import { describe, expect, it } from 'vitest';

import {
  getErrorMessage,
  matchesValidator,
  passwordStrengthValidator,
  usernameFormatValidator,
} from './form-errors';

describe('getErrorMessage', () => {
  it('ne renvoie rien sans erreur', () => {
    expect(getErrorMessage(null)).toBe('');
  });

  it.each([
    [{ required: true }, 'Ce champ est obligatoire.'],
    [{ email: true }, 'Adresse e-mail invalide.'],
    [{ minlength: { requiredLength: 8 } }, 'Au moins 8 caractères.'],
    [{ maxlength: { requiredLength: 30 } }, 'Au plus 30 caractères.'],
    [{ passwordMismatch: true }, 'Les mots de passe ne correspondent pas.'],
    [{ server: 'Ce nom est déjà pris.' }, 'Ce nom est déjà pris.'],
    [{ inconnue: true }, 'Valeur invalide.'],
  ])('traduit %o', (errors, message) => {
    expect(getErrorMessage(errors)).toBe(message);
  });
});

describe('usernameFormatValidator', () => {
  it.each(['lea.martin', 'Lea_M-2', ''])('accepte « %s »', (value) => {
    expect(usernameFormatValidator(new FormControl(value))).toBeNull();
  });

  it.each(['léa', 'lea martin', 'lea@martin'])('refuse « %s »', (value) => {
    expect(usernameFormatValidator(new FormControl(value))).toEqual({ usernameFormat: true });
  });
});

describe('passwordStrengthValidator', () => {
  it('accepte un mot de passe avec lettres et chiffres', () => {
    expect(passwordStrengthValidator(new FormControl('motdepasse1'))).toBeNull();
  });

  it.each(['motdepasse', '12345678'])('refuse « %s »', (value) => {
    expect(passwordStrengthValidator(new FormControl(value))).toEqual({ passwordStrength: true });
  });
});

describe('matchesValidator', () => {
  function createForm(password: string, confirmation: string) {
    const form = new FormGroup({
      password: new FormControl(password),
      confirmation: new FormControl(confirmation, [
        Validators.required,
        matchesValidator('password'),
      ]),
    });
    // Le champ ne connaît son groupe qu'après la création de celui-ci : on le revalide.
    form.controls.confirmation.updateValueAndValidity();
    return form;
  }

  it('accepte deux valeurs identiques', () => {
    expect(createForm('abc12345', 'abc12345').controls.confirmation.errors).toBeNull();
  });

  it('signale deux valeurs différentes', () => {
    expect(createForm('abc12345', 'abc99999').controls.confirmation.errors).toEqual({
      passwordMismatch: true,
    });
  });
});
