import { TestBed } from '@angular/core/testing';
import { MatSelect } from '@angular/material/select';
import { By } from '@angular/platform-browser';
import { describe, expect, it, vi } from 'vitest';

import type { SearchState } from '../../data/search-params';
import { SearchFiltersComponent } from './search-filters.component';

async function createFilters(state: SearchState) {
  TestBed.configureTestingModule({ imports: [SearchFiltersComponent] });
  const fixture = TestBed.createComponent(SearchFiltersComponent);
  fixture.componentRef.setInput('state', state);
  const changes = vi.fn();
  fixture.componentInstance.filtersChange.subscribe(changes);
  await fixture.whenStable();
  const selects = fixture.debugElement
    .queryAll(By.directive(MatSelect))
    .map((debug) => debug.componentInstance as MatSelect);
  return { fixture, changes, selects, element: fixture.nativeElement as HTMLElement };
}

describe('SearchFiltersComponent', () => {
  it('affiche les filtres choisis et le tri par date sans mots-clés', async () => {
    const { selects } = await createFilters({ subject: 'law', page: 1 });

    expect(selects.map((select) => select.value)).toEqual(['law', null, null, 'recent']);
  });

  it('trie par pertinence par défaut quand des mots-clés sont donnés', async () => {
    const { selects } = await createFilters({ q: 'sql', page: 1 });

    expect(selects[3]?.value).toBe('relevance');
  });

  it('émet le filtre choisi, ou undefined pour « Toutes »', async () => {
    const { selects, changes } = await createFilters({ page: 1 });
    const [subject, level] = selects;

    subject?.selectionChange.emit({ value: 'mathematics', source: subject });
    level?.selectionChange.emit({ value: null, source: level });

    expect(changes).toHaveBeenNthCalledWith(1, { subject: 'mathematics' });
    expect(changes).toHaveBeenNthCalledWith(2, { level: undefined });
  });

  it('propose d’effacer les filtres seulement s’il y en a', async () => {
    const empty = await createFilters({ q: 'sql', page: 1 });
    expect(empty.element.querySelector('button')).toBeNull();
    TestBed.resetTestingModule();

    const { element, changes } = await createFilters({ level: 'M1', fileType: 'pdf', page: 1 });
    element.querySelector('button')?.click();

    expect(changes).toHaveBeenCalledWith({
      subject: undefined,
      level: undefined,
      fileType: undefined,
    });
  });
});
