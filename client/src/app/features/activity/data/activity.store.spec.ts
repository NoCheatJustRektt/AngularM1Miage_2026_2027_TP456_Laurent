import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { Activity } from '@studyshare/shared';

import { TEST_OTHER_USER } from '../../../../testing/fixtures';
import { ACTIVITY_PAGE_SIZE, ActivityStore } from './activity.store';

function activity(id: string): Activity {
  return {
    id,
    type: 'friendship.accepted',
    actor: TEST_OTHER_USER,
    sheet: null,
    targetUser: TEST_OTHER_USER,
    group: null,
    createdAt: '2026-11-30T10:00:00.000Z',
  };
}

// Le store est testé avec la vraie ActivityApi : on vérifie aussi les requêtes envoyées.
describe('ActivityStore', () => {
  let store: ActivityStore;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [ActivityStore, provideHttpClient(), provideHttpClientTesting()],
    });
    store = TestBed.inject(ActivityStore);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
  });

  it('charge la première page, puis ajoute la suivante à la suite', () => {
    store.load();
    httpTesting
      .expectOne(`/api/activity/feed?page=1&limit=${ACTIVITY_PAGE_SIZE}`)
      .flush({ items: [activity('a1')], page: 1, limit: ACTIVITY_PAGE_SIZE, total: 2 });
    expect(store.hasMore()).toBe(true);

    store.loadMore();
    httpTesting
      .expectOne(`/api/activity/feed?page=2&limit=${ACTIVITY_PAGE_SIZE}`)
      .flush({ items: [activity('a2')], page: 2, limit: ACTIVITY_PAGE_SIZE, total: 2 });

    expect(store.activities().map((item) => item.id)).toEqual(['a1', 'a2']);
    expect(store.hasMore()).toBe(false);
    expect(store.isLoading()).toBe(false);
  });

  it('affiche un message si le fil ne peut pas être chargé', () => {
    store.load();
    httpTesting
      .expectOne(`/api/activity/feed?page=1&limit=${ACTIVITY_PAGE_SIZE}`)
      .flush(null, { status: 500, statusText: 'Erreur' });

    expect(store.error()).toBe("L'activité de vos amis n'a pas pu être chargée.");
  });
});
