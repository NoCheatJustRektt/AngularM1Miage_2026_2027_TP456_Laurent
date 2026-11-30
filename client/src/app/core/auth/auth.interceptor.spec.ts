import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { TEST_TOKEN } from '../../../testing/fixtures';
import { authInterceptor } from './auth.interceptor';

describe('authInterceptor', () => {
  let http: HttpClient;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
  });

  it('ajoute le jeton aux requêtes vers l’API', () => {
    localStorage.setItem('studyshare.token', TEST_TOKEN);

    http.get('/api/auth/me').subscribe();

    const request = httpTesting.expectOne('/api/auth/me');
    expect(request.request.headers.get('Authorization')).toBe(`Bearer ${TEST_TOKEN}`);
    request.flush({});
  });

  it('n’envoie jamais le jeton vers un autre site', () => {
    localStorage.setItem('studyshare.token', TEST_TOKEN);

    http.get('https://stockage.example.net/fichier.pdf').subscribe();

    const request = httpTesting.expectOne('https://stockage.example.net/fichier.pdf');
    expect(request.request.headers.has('Authorization')).toBe(false);
    request.flush({});
  });

  it('n’ajoute rien quand l’utilisateur n’est pas connecté', () => {
    http.get('/api/health').subscribe();

    const request = httpTesting.expectOne('/api/health');
    expect(request.request.headers.has('Authorization')).toBe(false);
    request.flush({});
  });
});
