import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { FriendsApi } from './friends.api';

describe('FriendsApi', () => {
  let api: FriendsApi;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(FriendsApi);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
  });

  it('lit mes amis, mes invitations et cherche des utilisateurs', async () => {
    const friends = firstValueFrom(api.listFriends());
    const sent = firstValueFrom(api.listRequests('sent'));
    const users = firstValueFrom(api.searchUsers('lea'));

    httpTesting.expectOne('/api/friends').flush([]);
    httpTesting.expectOne('/api/friends/requests?direction=sent').flush([]);
    httpTesting.expectOne('/api/users/search?q=lea').flush([]);

    expect(await friends).toEqual([]);
    expect(await sent).toEqual([]);
    expect(await users).toEqual([]);
  });

  it('envoie, accepte et annule une invitation, puis retire un ami', async () => {
    const sent = firstValueFrom(api.sendRequest('u2'));
    const accepted = firstValueFrom(api.respond('r1', 'accept'));
    const cancelled = firstValueFrom(api.cancel('r2'));
    const removed = firstValueFrom(api.removeFriend('u3'));

    const post = httpTesting.expectOne('/api/friends/requests');
    expect(post.request.method).toBe('POST');
    expect(post.request.body).toEqual({ userId: 'u2' });
    post.flush({ id: 'r3', status: 'pending' });
    const patch = httpTesting.expectOne('/api/friends/requests/r1');
    expect(patch.request.body).toEqual({ action: 'accept' });
    patch.flush({ id: 'r1', status: 'accepted' });
    const cancel = httpTesting.expectOne('/api/friends/requests/r2');
    expect(cancel.request.method).toBe('DELETE');
    cancel.flush(null);
    const remove = httpTesting.expectOne('/api/friends/u3');
    expect(remove.request.method).toBe('DELETE');
    remove.flush(null);

    expect(await sent).toEqual({ id: 'r3', status: 'pending' });
    expect(await accepted).toEqual({ id: 'r1', status: 'accepted' });
    await cancelled;
    await removed;
  });
});
