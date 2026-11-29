import type { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

import { PASSWORD_PATTERN, USERNAME_PATTERN } from '@studyshare/shared';

/** Message d'erreur en français pour la première erreur d'un champ de formulaire. */
export function getErrorMessage(errors: ValidationErrors | null | undefined): string {
  if (!errors) return '';
  if (errors['required']) return 'Ce champ est obligatoire.';
  if (errors['email']) return 'Adresse e-mail invalide.';
  if (errors['minlength']) {
    return `Au moins ${(errors['minlength'] as { requiredLength: number }).requiredLength} caractères.`;
  }
  if (errors['maxlength']) {
    return `Au plus ${(errors['maxlength'] as { requiredLength: number }).requiredLength} caractères.`;
  }
  if (errors['usernameFormat']) return 'Lettres, chiffres, « . », « _ » ou « - » uniquement.';
  if (errors['passwordStrength']) return 'Au moins une lettre et un chiffre.';
  if (errors['passwordMismatch']) return 'Les mots de passe ne correspondent pas.';
  if (typeof errors['server'] === 'string') return errors['server'];
  return 'Valeur invalide.';
}

/** Nom d'utilisateur : mêmes caractères que le serveur (qui le passe en minuscules). */
export const usernameFormatValidator: ValidatorFn = (control: AbstractControl) => {
  const value = String(control.value ?? '').toLowerCase();
  return value === '' || USERNAME_PATTERN.test(value) ? null : { usernameFormat: true };
};

/** Mot de passe : au moins une lettre et un chiffre, comme sur le serveur. */
export const passwordStrengthValidator: ValidatorFn = (control: AbstractControl) => {
  const value = String(control.value ?? '');
  return value === '' || PASSWORD_PATTERN.test(value) ? null : { passwordStrength: true };
};

/** Le champ doit être identique au champ frère `otherControlName` (confirmation). */
export function matchesValidator(otherControlName: string): ValidatorFn {
  return (control: AbstractControl) => {
    const other = control.parent?.get(otherControlName);
    return !other || control.value === other.value ? null : { passwordMismatch: true };
  };
}
