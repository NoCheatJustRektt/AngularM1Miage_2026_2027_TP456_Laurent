import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';

import {
  FILE_TYPE_FILTERS,
  LEVELS,
  SHEET_SORTS,
  type SheetSearchQuery,
  type SheetSort,
  SUBJECTS,
} from '@studyshare/shared';

import {
  FILE_TYPE_LABELS,
  LEVEL_LABELS,
  SORT_LABELS,
  SUBJECT_LABELS,
} from '../../../../shared/utils/labels';
import type { SearchState } from '../../data/search-params';

/** Modification demandée par les filtres : `undefined` retire un filtre. */
export type SearchFiltersChange = Partial<
  Pick<SheetSearchQuery, 'subject' | 'level' | 'fileType' | 'sort'>
>;

/** Filtres de la recherche (matière, niveau, type de fichier) et tri. */
@Component({
  selector: 'app-search-filters',
  imports: [MatButtonModule, MatFormFieldModule, MatSelectModule],
  templateUrl: './search-filters.component.html',
  styleUrl: './search-filters.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SearchFiltersComponent {
  readonly state = input.required<SearchState>();
  readonly filtersChange = output<SearchFiltersChange>();

  protected readonly subjects = SUBJECTS.map((value) => ({ value, label: SUBJECT_LABELS[value] }));
  protected readonly levels = LEVELS.map((value) => ({ value, label: LEVEL_LABELS[value] }));
  protected readonly fileTypes = FILE_TYPE_FILTERS.map((value) => ({
    value,
    label: FILE_TYPE_LABELS[value],
  }));
  protected readonly sorts = SHEET_SORTS.map((value) => ({ value, label: SORT_LABELS[value] }));

  /** Sans mots-clés, la pertinence n'a pas de sens : le serveur trie par date. */
  protected readonly effectiveSort = computed<SheetSort>(
    () => this.state().sort ?? (this.state().q ? 'relevance' : 'recent'),
  );

  protected readonly hasFilters = computed(() => {
    const { subject, level, fileType } = this.state();
    return Boolean(subject ?? level ?? fileType);
  });

  protected change(change: SearchFiltersChange): void {
    this.filtersChange.emit(change);
  }

  protected clearFilters(): void {
    this.filtersChange.emit({ subject: undefined, level: undefined, fileType: undefined });
  }
}
