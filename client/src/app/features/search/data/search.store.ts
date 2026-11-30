import { inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, map, of, Subject, switchMap } from 'rxjs';

import { DEFAULT_PAGE_SIZE, type SheetSearchQuery, type SheetSummary } from '@studyshare/shared';

import { getApiErrorMessage } from '../../../shared/utils/api-errors';
import { SearchApi } from './search.api';

export const SEARCH_PAGE_SIZE = DEFAULT_PAGE_SIZE;

type SearchOutcome =
  { ok: true; items: SheetSummary[]; total: number } | { ok: false; error: string };

/**
 * Résultats de la recherche ouverte. Fourni par la page (une instance par page) ;
 * une nouvelle recherche annule la précédente si elle n'a pas encore répondu.
 */
@Injectable()
export class SearchStore {
  private readonly api = inject(SearchApi);
  private readonly requests = new Subject<SheetSearchQuery>();

  readonly results = signal<SheetSummary[]>([]);
  readonly total = signal(0);
  readonly isLoading = signal(false);
  readonly error = signal<string | null>(null);

  constructor() {
    this.requests
      .pipe(
        switchMap((query) =>
          this.api.search({ ...query, limit: SEARCH_PAGE_SIZE }).pipe(
            map((page): SearchOutcome => ({ ok: true, items: page.items, total: page.total })),
            catchError((error: unknown) =>
              of<SearchOutcome>({
                ok: false,
                error: getApiErrorMessage(error, 'La recherche a échoué. Réessayez.'),
              }),
            ),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((outcome) => {
        this.isLoading.set(false);
        if (outcome.ok) {
          this.results.set(outcome.items);
          this.total.set(outcome.total);
          this.error.set(null);
        } else {
          this.results.set([]);
          this.total.set(0);
          this.error.set(outcome.error);
        }
      });
  }

  search(query: SheetSearchQuery): void {
    this.isLoading.set(true);
    this.requests.next(query);
  }
}
