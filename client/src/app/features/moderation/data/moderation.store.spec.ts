import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { ModerationSheet } from '@studyshare/shared';

import { TEST_OTHER_USER, TEST_SHEET, TEST_SHEET_SUMMARY } from '../../../../testing/fixtures';
import { MODERATION_PAGE_SIZE, ModerationStore } from './moderation.store';

const REPORTED: ModerationSheet = {
  ...TEST_SHEET_SUMMARY,
  status: 'reported',
  reports: [
    {
      reason: 'spam',
      comment: null,
      reporter: TEST_OTHER_USER,
      createdAt: '2026-11-30T10:00:00.000Z',
    },
  ],
};

// Le store est testé avec la vraie ModerationApi : on vérifie aussi les requêtes envoyées.
describe('ModerationStore', () => {
  let store: ModerationStore;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [ModerationStore, provideHttpClient(), provideHttpClientTesting()],
    });
    store = TestBed.inject(ModerationStore);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
  });

  it('charge la file de modération', () => {
    store.load(2);
    httpTesting
      .expectOne(`/api/moderation/sheets?page=2&limit=${MODERATION_PAGE_SIZE}`)
      .flush({ items: [REPORTED], page: 2, limit: MODERATION_PAGE_SIZE, total: 21 });

    expect(store.sheets()).toEqual([REPORTED]);
    expect(store.total()).toBe(21);
    expect(store.page()).toBe(2);
  });

  it('retire de la file la fiche traitée', async () => {
    store.load();
    httpTesting
      .expectOne(`/api/moderation/sheets?page=1&limit=${MODERATION_PAGE_SIZE}`)
      .flush({ items: [REPORTED], page: 1, limit: MODERATION_PAGE_SIZE, total: 1 });

    const decision = firstValueFrom(store.decide(REPORTED.id, 'archive'));
    const request = httpTesting.expectOne(`/api/moderation/sheets/${REPORTED.id}`);
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({ decision: 'archive' });
    request.flush({ ...TEST_SHEET, status: 'archived', archivedByModerator: true });
    await decision;

    expect(store.sheets()).toEqual([]);
    expect(store.total()).toBe(0);
  });

  it('affiche un message si la file ne peut pas être chargée', () => {
    store.load();
    httpTesting
      .expectOne(`/api/moderation/sheets?page=1&limit=${MODERATION_PAGE_SIZE}`)
      .flush(null, { status: 403, statusText: 'Interdit' });

    expect(store.error()).toContain('Réessayez');
  });
});
