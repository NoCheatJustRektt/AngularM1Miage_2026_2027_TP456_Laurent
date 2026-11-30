import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatPaginator } from '@angular/material/paginator';
import { By } from '@angular/platform-browser';
import { ActivatedRoute, type Params, provideRouter, Router } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';

import type { SheetSummary } from '@studyshare/shared';

import { TEST_SHEET_SUMMARY } from '../../../../../testing/fixtures';
import { SearchFiltersComponent } from '../../components/search-filters/search-filters.component';
import { SearchStore } from '../../data/search.store';
import { SearchPage } from './search.page';

function createFakeStore() {
  return {
    results: signal<SheetSummary[]>([]),
    total: signal(0),
    isLoading: signal(false),
    error: signal<string | null>(null),
    search: vi.fn(),
  };
}

async function createPage(params: Params = {}) {
  const store = createFakeStore();
  const queryParams = new BehaviorSubject<Params>(params);
  TestBed.configureTestingModule({
    imports: [SearchPage],
    providers: [provideRouter([]), { provide: ActivatedRoute, useValue: { queryParams } }],
  });
  // Le store est fourni par la page elle-même : on le remplace à ce niveau.
  TestBed.overrideComponent(SearchPage, {
    set: { providers: [{ provide: SearchStore, useValue: store }] },
  });
  const router = TestBed.inject(Router);
  const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
  const fixture = TestBed.createComponent(SearchPage);
  await fixture.whenStable();
  return { fixture, store, queryParams, navigate, element: fixture.nativeElement as HTMLElement };
}

/** Paramètres d'adresse demandés par le dernier appel à router.navigate. */
function lastQueryParams(navigate: ReturnType<typeof vi.spyOn>): Params | undefined {
  const extras = navigate.mock.lastCall?.[1] as { queryParams?: Params } | undefined;
  return extras?.queryParams;
}

describe('SearchPage', () => {
  it('lance la recherche décrite par l’adresse et préremplit les mots-clés', async () => {
    const { store, element } = await createPage({ q: 'sql', level: 'M1', page: '2' });

    expect(store.search).toHaveBeenCalledWith(
      expect.objectContaining({ q: 'sql', level: 'M1', page: 2 }),
    );
    expect(element.querySelector<HTMLInputElement>('input[type="search"]')?.value).toBe('sql');
  });

  it('relance la recherche quand l’adresse change (retour arrière, lien partagé…)', async () => {
    const { store, queryParams } = await createPage();

    queryParams.next({ subject: 'law' });

    expect(store.search).toHaveBeenLastCalledWith(expect.objectContaining({ subject: 'law' }));
  });

  it('met les mots-clés dans l’adresse et revient à la première page', async () => {
    const { fixture, element, navigate } = await createPage({ level: 'L3', page: '4' });
    const input = element.querySelector<HTMLInputElement>('input[type="search"]');
    if (!input) throw new Error('champ de recherche absent');

    input.value = 'normalisation';
    input.dispatchEvent(new Event('input'));
    element.querySelector('form')?.dispatchEvent(new Event('submit'));
    await fixture.whenStable();

    expect(lastQueryParams(navigate)).toEqual({ q: 'normalisation', level: 'L3' });
  });

  it('applique un filtre en gardant les mots-clés', async () => {
    const { fixture, navigate } = await createPage({ q: 'sql', page: '3' });
    const filters = fixture.debugElement.query(By.directive(SearchFiltersComponent))
      .componentInstance as SearchFiltersComponent;

    filters.filtersChange.emit({ fileType: 'pdf' });

    expect(lastQueryParams(navigate)).toEqual({ q: 'sql', fileType: 'pdf' });
  });

  it('affiche les résultats, leur nombre et change de page', async () => {
    const { fixture, store, element, navigate } = await createPage({ q: 'sql' });
    store.results.set([TEST_SHEET_SUMMARY]);
    store.total.set(45);
    await fixture.whenStable();

    expect(element.textContent).toContain('45 fiches trouvées');
    expect(element.querySelectorAll('app-sheet-card')).toHaveLength(1);

    const paginator = fixture.debugElement.query(By.directive(MatPaginator))
      .componentInstance as MatPaginator;
    paginator.page.emit({ pageIndex: 1, pageSize: 20, length: 45 });

    expect(lastQueryParams(navigate)).toEqual({ q: 'sql', page: 2 });
  });

  it('distingue « aucun résultat » de « aucune fiche publiée »', async () => {
    const withCriteria = await createPage({ q: 'chimie' });
    expect(withCriteria.element.textContent).toContain('Aucune fiche ne correspond');
    TestBed.resetTestingModule();

    const withoutCriteria = await createPage();
    expect(withoutCriteria.element.textContent).toContain('Aucune fiche publiée');
  });

  it('affiche l’erreur de la recherche', async () => {
    const { fixture, store, element } = await createPage();
    store.error.set('La recherche a échoué. Réessayez.');
    await fixture.whenStable();

    expect(element.querySelector('[role="alert"]')?.textContent).toContain('La recherche a échoué');
  });
});
