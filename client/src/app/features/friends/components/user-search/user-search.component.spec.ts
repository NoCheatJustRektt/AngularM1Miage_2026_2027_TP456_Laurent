import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { UserSearchResult } from '@studyshare/shared';

import { TEST_OTHER_USER } from '../../../../../testing/fixtures';
import { USER_SEARCH_DEBOUNCE_MS, UserSearchComponent } from './user-search.component';

const RESULT: UserSearchResult = { ...TEST_OTHER_USER, relation: 'none' };

async function createSearch(results: UserSearchResult[] | null = null) {
  TestBed.configureTestingModule({
    imports: [UserSearchComponent],
    providers: [provideRouter([])],
  });
  const fixture = TestBed.createComponent(UserSearchComponent);
  fixture.componentRef.setInput('results', results);
  const queryChange = vi.fn();
  const invite = vi.fn();
  fixture.componentInstance.queryChange.subscribe(queryChange);
  fixture.componentInstance.invite.subscribe(invite);
  await fixture.whenStable();
  return { fixture, queryChange, invite, element: fixture.nativeElement as HTMLElement };
}

describe('UserSearchComponent', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('attend la fin de la frappe avant d’émettre la recherche', async () => {
    const { element, queryChange } = await createSearch();
    vi.useFakeTimers();
    const input = element.querySelector('input');
    if (!input) throw new Error('champ absent');

    input.value = 'to';
    input.dispatchEvent(new Event('input'));
    input.value = 'tom';
    input.dispatchEvent(new Event('input'));
    vi.advanceTimersByTime(USER_SEARCH_DEBOUNCE_MS);

    expect(queryChange).toHaveBeenCalledTimes(1);
    expect(queryChange).toHaveBeenCalledWith('tom');
  });

  it('affiche chaque utilisateur avec ses études, un lien vers son profil et l’invitation', async () => {
    const { element, invite } = await createSearch([RESULT]);

    const link = element.querySelector<HTMLAnchorElement>('.name');
    expect(link?.textContent).toBe('tom.dupont');
    expect(link?.getAttribute('href')).toBe(`/users/${RESULT.id}`);
    expect(element.textContent).toContain('MIAGE · Master 2');

    element.querySelector('app-relation-button button')?.dispatchEvent(new Event('click'));
    expect(invite).toHaveBeenCalledWith(RESULT);
  });

  it('indique quand personne ne correspond', async () => {
    const { element } = await createSearch([]);

    expect(element.textContent).toContain('Aucun utilisateur ne correspond.');
  });
});
