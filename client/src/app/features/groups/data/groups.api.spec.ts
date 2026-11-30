import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { TEST_GROUP } from '../../../../testing/fixtures';
import { GroupsApi } from './groups.api';

describe('GroupsApi', () => {
  let api: GroupsApi;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(GroupsApi);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
  });

  it('lit mes groupes, un groupe, ses fiches et mes amis', async () => {
    const groups = firstValueFrom(api.list());
    const group = firstValueFrom(api.get('g1'));
    const sheets = firstValueFrom(api.listSheets('g1', 2, 12));
    const friends = firstValueFrom(api.listFriends());

    httpTesting.expectOne('/api/groups').flush([TEST_GROUP]);
    httpTesting.expectOne('/api/groups/g1').flush(TEST_GROUP);
    httpTesting
      .expectOne('/api/groups/g1/sheets?page=2&limit=12')
      .flush({ items: [], page: 2, limit: 12, total: 0 });
    httpTesting.expectOne('/api/friends').flush([]);

    expect(await groups).toEqual([TEST_GROUP]);
    expect(await group).toEqual(TEST_GROUP);
    expect((await sheets).page).toBe(2);
    expect(await friends).toEqual([]);
  });

  it('crée, modifie, supprime un groupe et gère ses membres', async () => {
    const created = firstValueFrom(api.create({ name: 'BDD M1' }));
    const updated = firstValueFrom(api.update('g1', { description: null }));
    const deleted = firstValueFrom(api.delete('g1'));
    const added = firstValueFrom(api.addMember('g1', 'u2'));
    const removed = firstValueFrom(api.removeMember('g1', 'u2'));

    const post = httpTesting.expectOne(
      (request) => request.method === 'POST' && request.url === '/api/groups',
    );
    expect(post.request.body).toEqual({ name: 'BDD M1' });
    post.flush(TEST_GROUP);
    const patch = httpTesting.expectOne((request) => request.method === 'PATCH');
    expect(patch.request.body).toEqual({ description: null });
    patch.flush(TEST_GROUP);
    httpTesting
      .expectOne((request) => request.method === 'DELETE' && request.url === '/api/groups/g1')
      .flush(null);
    const member = httpTesting.expectOne('/api/groups/g1/members');
    expect(member.request.body).toEqual({ userId: 'u2' });
    member.flush(TEST_GROUP);
    httpTesting.expectOne('/api/groups/g1/members/u2').flush(null);

    expect(await created).toEqual(TEST_GROUP);
    expect(await updated).toEqual(TEST_GROUP);
    await deleted;
    expect(await added).toEqual(TEST_GROUP);
    await removed;
  });
});
