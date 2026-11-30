import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule, type PageEvent } from '@angular/material/paginator';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { ActivatedRoute, Router } from '@angular/router';
import { map } from 'rxjs';

import { SEARCH_QUERY_MAX_LENGTH } from '@studyshare/shared';

import { EmptyStateComponent } from '../../../../shared/ui/empty-state/empty-state.component';
import { SheetCardComponent } from '../../../../shared/ui/sheet-card/sheet-card.component';
import {
  type SearchFiltersChange,
  SearchFiltersComponent,
} from '../../components/search-filters/search-filters.component';
import { SEARCH_PAGE_SIZE, SearchStore } from '../../data/search.store';
import { readSearchParams, type SearchState, toSearchParams } from '../../data/search-params';

/**
 * Page « Recherche ». L'adresse de la page est la seule source de la recherche :
 * chaque changement (mots-clés, filtre, tri, page) modifie l'adresse, qui relance la recherche.
 * La page peut donc être rechargée ou partagée.
 */
@Component({
  selector: 'app-search-page',
  imports: [
    EmptyStateComponent,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatPaginatorModule,
    MatProgressSpinnerModule,
    ReactiveFormsModule,
    SearchFiltersComponent,
    SheetCardComponent,
  ],
  providers: [SearchStore],
  templateUrl: './search.page.html',
  styleUrl: './search.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SearchPage {
  protected readonly store = inject(SearchStore);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly pageSize = SEARCH_PAGE_SIZE;
  protected readonly maxLength = SEARCH_QUERY_MAX_LENGTH;
  protected readonly queryControl = new FormControl('', { nonNullable: true });
  protected readonly state = signal<SearchState>({ page: 1 });

  protected readonly hasCriteria = computed(() => {
    const { q, subject, level, fileType } = this.state();
    return Boolean(q ?? subject ?? level ?? fileType);
  });

  protected readonly resultsLabel = computed(() => {
    const total = this.store.total();
    return total > 1 ? `${total} fiches trouvées` : `${total} fiche trouvée`;
  });

  constructor() {
    this.route.queryParams.pipe(map(readSearchParams), takeUntilDestroyed()).subscribe((state) => {
      this.state.set(state);
      this.queryControl.setValue(state.q ?? '', { emitEvent: false });
      this.store.search(state);
    });
  }

  protected submitQuery(event: Event): void {
    // Formulaire sans FormGroup : on empêche le navigateur de recharger la page.
    event.preventDefault();
    this.navigate({ ...this.state(), q: this.queryControl.value, page: 1 });
  }

  protected clearQuery(): void {
    this.queryControl.setValue('');
    this.navigate({ ...this.state(), q: undefined, sort: undefined, page: 1 });
  }

  protected changeFilters(change: SearchFiltersChange): void {
    this.navigate({ ...this.state(), ...change, page: 1 });
  }

  protected changePage(event: PageEvent): void {
    this.navigate({ ...this.state(), page: event.pageIndex + 1 });
  }

  private navigate(state: SearchState): void {
    void this.router.navigate([], { relativeTo: this.route, queryParams: toSearchParams(state) });
  }
}
