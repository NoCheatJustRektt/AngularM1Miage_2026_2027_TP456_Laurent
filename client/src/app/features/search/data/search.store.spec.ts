import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';

import type { Paginated, SheetSummary } from '@studyshare/shared';

import { TEST_SHEET_SUMMARY } from '../../../../testing/fixtures';
import { SearchApi } from './search.api';
import { SEARCH_PAGE_SIZE, SearchStore } from './search.store';

function createStore(search: SearchApi['search']) {
  const api = { search: vi.fn(search) };
  TestBed.configureTestingModule({
    providers: [SearchStore, { provide: SearchApi, useValue: api }],
  });
  return { store: TestBed.inject(SearchStore), api };
}

describe('SearchStore', () => {
  it('charge les résultats et le total, par pages de 20', () => {
    const { store, api } = createStore(() =>
      of({ items: [TEST_SHEET_SUMMARY], page: 1, limit: 20, total: 1 }),
    );

    store.search({ q: 'sql', page: 1 });

    expect(api.search).toHaveBeenCalledWith({ q: 'sql', page: 1, limit: SEARCH_PAGE_SIZE });
    expect(store.results()).toEqual([TEST_SHEET_SUMMARY]);
    expect(store.total()).toBe(1);
    expect(store.isLoading()).toBe(false);
    expect(store.error()).toBeNull();
  });

  it('indique que la recherche est en cours tant que le serveur n’a pas répondu', () => {
    const { store } = createStore(() => new Subject<Paginated<SheetSummary>>());

    store.search({ page: 1 });

    expect(store.isLoading()).toBe(true);
  });

  it('affiche le message d’erreur du serveur et vide les résultats', () => {
    const { store } = createStore(() =>
      throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            error: { error: { code: 'VALIDATION_ERROR', message: 'Paramètres invalides.' } },
          }),
      ),
    );

    store.search({ page: 1 });

    expect(store.error()).toBe('Paramètres invalides.');
    expect(store.results()).toEqual([]);
    expect(store.isLoading()).toBe(false);
  });

  it('ignore la réponse d’une recherche remplacée par une plus récente', () => {
    const first = new Subject<Paginated<SheetSummary>>();
    const second = new Subject<Paginated<SheetSummary>>();
    const responses = [first, second];
    const { store } = createStore(() => responses.shift() ?? new Subject());

    store.search({ q: 'ancienne', page: 1 });
    store.search({ q: 'nouvelle', page: 1 });
    second.next({ items: [], page: 1, limit: 20, total: 0 });
    first.next({ items: [TEST_SHEET_SUMMARY], page: 1, limit: 20, total: 1 });

    expect(store.results()).toEqual([]);
    expect(store.total()).toBe(0);
  });
});
