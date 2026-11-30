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

  it('lit le profil et les fiches d’un utilisateur, et l’invite', async () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const httpTesting = TestBed.inject(HttpTestingController);
    const api = TestBed.inject(UsersApi);

    const profile = firstValueFrom(api.getProfile('u2'));
    const sheets = firstValueFrom(api.getUserSheets('u2', 2, 12));
    const invitation = firstValueFrom(api.sendFriendRequest('u2'));

    httpTesting.expectOne('/api/users/u2').flush({ id: 'u2' });
    httpTesting
      .expectOne('/api/users/u2/sheets?page=2&limit=12')
      .flush({ items: [], page: 2, limit: 12, total: 0 });
    const post = httpTesting.expectOne('/api/friends/requests');
    expect(post.request.body).toEqual({ userId: 'u2' });
    post.flush({ id: 'r1', status: 'pending' });

    expect((await profile).id).toBe('u2');
    expect((await sheets).page).toBe(2);
    expect((await invitation).status).toBe('pending');
    httpTesting.verify();
  });
});
