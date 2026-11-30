import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { TEST_TOKEN, TEST_USER } from '../../../testing/fixtures';
import { AuthApi } from './auth.api';

describe('AuthApi', () => {
  let authApi: AuthApi;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    authApi = TestBed.inject(AuthApi);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
  });

  it('envoie l’inscription en POST /auth/register', async () => {
    const account = { username: 'lea.martin', email: 'lea@example.net', password: 'motdepasse1' };
    const response = firstValueFrom(authApi.register(account));

    const request = httpTesting.expectOne('/api/auth/register');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(account);
    request.flush({ token: TEST_TOKEN, user: TEST_USER });

    expect(await response).toEqual({ token: TEST_TOKEN, user: TEST_USER });
  });

  it('envoie la connexion en POST /auth/login', async () => {
    const response = firstValueFrom(
      authApi.login({ email: 'lea@example.net', password: 'motdepasse1' }),
    );

    const request = httpTesting.expectOne('/api/auth/login');
    expect(request.request.method).toBe('POST');
    request.flush({ token: TEST_TOKEN, user: TEST_USER });

    expect((await response).user).toEqual(TEST_USER);
  });

  it("récupère l'utilisateur connecté en GET /auth/me", async () => {
    const response = firstValueFrom(authApi.me());

    httpTesting.expectOne({ method: 'GET', url: '/api/auth/me' }).flush(TEST_USER);

    expect(await response).toEqual(TEST_USER);
  });
});
