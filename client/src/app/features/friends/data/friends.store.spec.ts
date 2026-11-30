import { TestBed } from '@angular/core/testing';
import { firstValueFrom, of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';

import type { UserSearchResult } from '@studyshare/shared';

import { TEST_FRIEND_REQUEST, TEST_OTHER_USER } from '../../../../testing/fixtures';
import { FriendsApi } from './friends.api';
import { FriendsStore } from './friends.store';

const SEARCH_RESULT: UserSearchResult = { ...TEST_OTHER_USER, relation: 'none' };

function createStore(overrides: Partial<Record<keyof FriendsApi, unknown>> = {}) {
  const api = {
    listFriends: vi.fn(() => of([TEST_OTHER_USER])),
    listRequests: vi.fn((direction: string) =>
      of(direction === 'received' ? [TEST_FRIEND_REQUEST] : []),
    ),
    sendRequest: vi.fn(() => of({ id: 'r1', status: 'pending' })),
    respond: vi.fn(() => of({ id: TEST_FRIEND_REQUEST.id, status: 'accepted' })),
    cancel: vi.fn(() => of(undefined)),
    removeFriend: vi.fn(() => of(undefined)),
    searchUsers: vi.fn(() => of([SEARCH_RESULT])),
    ...overrides,
  };
  TestBed.configureTestingModule({
    providers: [FriendsStore, { provide: FriendsApi, useValue: api }],
  });
  return { store: TestBed.inject(FriendsStore), api };
}

describe('FriendsStore', () => {
  it('charge mes amis et mes invitations reçues et envoyées', () => {
    const { store } = createStore();

    store.load();

    expect(store.friends()).toEqual([TEST_OTHER_USER]);
    expect(store.received()).toEqual([TEST_FRIEND_REQUEST]);
    expect(store.sent()).toEqual([]);
    expect(store.isLoading()).toBe(false);
  });

  it('affiche un message si le chargement échoue', () => {
    const { store } = createStore({ listFriends: vi.fn(() => throwError(() => new Error('x'))) });

    store.load();

    expect(store.error()).toContain('Réessayez');
  });

  it('ne cherche qu’à partir de 2 caractères', () => {
    const { store, api } = createStore();

    store.search(' l ');
    expect(api.searchUsers).not.toHaveBeenCalled();
    expect(store.searchResults()).toBeNull();

    store.search('lea');
    expect(api.searchUsers).toHaveBeenCalledWith('lea');
    expect(store.searchResults()).toEqual([SEARCH_RESULT]);
  });

  it('après une invitation, met à jour le résultat de recherche', async () => {
    const { store } = createStore();
    store.search('tom');

    await firstValueFrom(store.invite(SEARCH_RESULT));

    expect(store.searchResults()?.[0]?.relation).toBe('request_sent');
  });

  it('une invitation croisée rend ami directement', async () => {
    const { store } = createStore({
      sendRequest: vi.fn(() => of({ id: 'r1', status: 'accepted' })),
    });
    store.search('tom');

    await firstValueFrom(store.invite(SEARCH_RESULT));

    expect(store.searchResults()?.[0]?.relation).toBe('friend');
  });

  it('accepter ou refuser retire l’invitation reçue', async () => {
    const { store, api } = createStore();
    store.load();

    await firstValueFrom(store.decline(TEST_FRIEND_REQUEST));

    expect(api.respond).toHaveBeenCalledWith(TEST_FRIEND_REQUEST.id, 'decline');
    expect(store.received()).toEqual([]);
  });

  it('retire un ami de la liste', async () => {
    const { store, api } = createStore();
    store.load();

    await firstValueFrom(store.removeFriend(TEST_OTHER_USER));

    expect(api.removeFriend).toHaveBeenCalledWith(TEST_OTHER_USER.id);
    expect(store.friends()).toEqual([]);
  });
});
