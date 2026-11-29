import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { describe, expect, it } from 'vitest';

import { TEST_USER } from '../../../../testing/fixtures';
import { UsersApi } from './users.api';

describe('UsersApi', () => {
  it('envoie les modifications du profil en PATCH /users/me', async () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const httpTesting = TestBed.inject(HttpTestingController);

    const response = firstValueFrom(TestBed.inject(UsersApi).updateMe({ level: 'M2' }));

    const request = httpTesting.expectOne('/api/users/me');
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({ level: 'M2' });
    request.flush({ ...TEST_USER, level: 'M2' });
    expect((await response).level).toBe('M2');
    httpTesting.verify();
  });
});
