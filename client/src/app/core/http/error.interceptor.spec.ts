import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AuthStore } from '../auth/auth.store';
import { NotificationService } from '../notifications/notification.service';
import { errorInterceptor } from './error.interceptor';

describe('errorInterceptor', () => {
  let http: HttpClient;
  let httpTesting: HttpTestingController;
  const authStore = { logout: vi.fn() };
  const notifications = { error: vi.fn() };

  beforeEach(() => {
    authStore.logout.mockReset();
    notifications.error.mockReset();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
        { provide: AuthStore, useValue: authStore },
        { provide: NotificationService, useValue: notifications },
      ],
    });
    http = TestBed.inject(HttpClient);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  function failWith(status: number, headers: Record<string, string> = {}) {
    const onError = vi.fn();
    http.get('/api/test', { headers }).subscribe({ error: onError });
    httpTesting.expectOne('/api/test').flush({}, { status, statusText: 'Erreur' });
    return onError;
  }

  it('déconnecte et prévient quand la session a expiré (401 avec jeton)', () => {
    const onError = failWith(401, { Authorization: 'Bearer ancien-jeton' });

    expect(authStore.logout).toHaveBeenCalled();
    expect(notifications.error).toHaveBeenCalledWith('Votre session a expiré. Reconnectez-vous.');
    expect(onError).toHaveBeenCalled();
  });

  it('laisse la page gérer un 401 sans jeton (mauvais mot de passe)', () => {
    failWith(401);

    expect(authStore.logout).not.toHaveBeenCalled();
    expect(notifications.error).not.toHaveBeenCalled();
  });

  it('prévient quand le serveur est injoignable', () => {
    const onError = vi.fn();
    http.get('/api/test').subscribe({ error: onError });
    httpTesting.expectOne('/api/test').error(new ProgressEvent('error'));

    expect(notifications.error).toHaveBeenCalledWith(
      'Impossible de joindre le serveur. Vérifiez votre connexion.',
    );
    expect(onError).toHaveBeenCalled();
  });

  it('prévient en cas d’erreur du serveur (500)', () => {
    failWith(500);

    expect(notifications.error).toHaveBeenCalledWith(
      'Une erreur est survenue sur le serveur. Réessayez plus tard.',
    );
  });

  it('laisse les erreurs métier (409) aux pages', () => {
    const onError = failWith(409);

    expect(notifications.error).not.toHaveBeenCalled();
    expect(onError).toHaveBeenCalled();
  });
});
