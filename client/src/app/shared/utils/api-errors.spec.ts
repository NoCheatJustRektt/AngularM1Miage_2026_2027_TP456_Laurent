import { HttpErrorResponse } from '@angular/common/http';
import { describe, expect, it } from 'vitest';

import { getApiError, getApiErrorMessage } from './api-errors';

const conflict = new HttpErrorResponse({
  status: 409,
  error: { error: { code: 'EMAIL_TAKEN', message: 'Un compte existe déjà avec cet e-mail.' } },
});

describe('getApiError', () => {
  it("extrait le code et le message d'une erreur de l'API", () => {
    expect(getApiError(conflict)).toEqual({
      code: 'EMAIL_TAKEN',
      message: 'Un compte existe déjà avec cet e-mail.',
    });
  });

  it('renvoie null pour une erreur sans corps au format de l’API', () => {
    expect(getApiError(new HttpErrorResponse({ status: 0 }))).toBeNull();
    expect(getApiError(new Error('autre'))).toBeNull();
  });
});

describe('getApiErrorMessage', () => {
  it("renvoie le message de l'API, ou le message par défaut", () => {
    expect(getApiErrorMessage(conflict, 'Erreur')).toBe('Un compte existe déjà avec cet e-mail.');
    expect(getApiErrorMessage(new Error('autre'), 'Erreur')).toBe('Erreur');
  });
});
