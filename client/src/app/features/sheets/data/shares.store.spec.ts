import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { Share } from '@studyshare/shared';

import { TEST_GROUP, TEST_OTHER_USER } from '../../../../testing/fixtures';
import { SharesStore } from './shares.store';

const USER_SHARE: Share = {
  id: 's1',
  targetType: 'user',
  target: TEST_OTHER_USER,
  createdAt: '2026-11-30T10:00:00.000Z',
};

// Le store est testé avec la vraie SharesApi : on vérifie aussi les requêtes envoyées.
describe('SharesStore', () => {
  let store: SharesStore;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [SharesStore, provideHttpClient(), provideHttpClientTesting()],
    });
    store = TestBed.inject(SharesStore);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
  });

  function load(shares: Share[] = []): void {
    store.load('sheet1');
    httpTesting.expectOne('/api/sheets/sheet1/shares').flush(shares);
    httpTesting.expectOne('/api/friends').flush([TEST_OTHER_USER]);
    httpTesting.expectOne('/api/groups').flush([TEST_GROUP]);
  }

  it('propose mes amis et mes groupes qui n’ont pas encore accès', () => {
    load([USER_SHARE]);

    expect(store.shares()).toEqual([USER_SHARE]);
    expect(store.candidates()).toEqual([
      { targetType: 'group', id: TEST_GROUP.id, label: 'BDD M1' },
    ]);
  });

  it('partage avec un groupe puis l’affiche dans la liste', async () => {
    load();
    const groupShare: Share = {
      id: 's2',
      targetType: 'group',
      target: { id: TEST_GROUP.id, name: TEST_GROUP.name },
      createdAt: '2026-11-30T11:00:00.000Z',
    };

    const result = firstValueFrom(
      store.share('sheet1', { targetType: 'group', id: TEST_GROUP.id, label: 'BDD M1' }),
    );
    const request = httpTesting.expectOne('/api/sheets/sheet1/shares');
    expect(request.request.body).toEqual({ targetType: 'group', targetId: TEST_GROUP.id });
    request.flush(groupShare);
    await result;

    expect(store.shares()).toEqual([groupShare]);
  });

  it('arrête un partage et le retire de la liste', async () => {
    load([USER_SHARE]);

    const result = firstValueFrom(store.revoke('sheet1', USER_SHARE));
    const request = httpTesting.expectOne('/api/sheets/sheet1/shares/s1');
    expect(request.request.method).toBe('DELETE');
    request.flush(null);
    await result;

    expect(store.shares()).toEqual([]);
  });

  it('affiche un message si le chargement échoue', () => {
    store.load('sheet1');
    httpTesting
      .expectOne('/api/sheets/sheet1/shares')
      .flush(null, { status: 500, statusText: 'Erreur' });
    httpTesting.match('/api/friends');
    httpTesting.match('/api/groups');

    expect(store.error()).toContain('Réessayez');
  });
});
