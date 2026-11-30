import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom, of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';

import { TEST_GROUP, TEST_OTHER_USER } from '../../../../testing/fixtures';
import { GroupsApi } from './groups.api';
import { GROUP_SHEETS_PAGE_SIZE, GroupsStore } from './groups.store';

function createStore(overrides: Partial<Record<keyof GroupsApi, unknown>> = {}) {
  const api = {
    list: vi.fn(() => of([TEST_GROUP])),
    get: vi.fn(() => of(TEST_GROUP)),
    listSheets: vi.fn(() => of({ items: [], page: 1, limit: 12, total: 0 })),
    listFriends: vi.fn(() => of([TEST_OTHER_USER])),
    create: vi.fn(() => of({ ...TEST_GROUP, id: 'g2', name: 'Algorithmique' })),
    update: vi.fn(() => of({ ...TEST_GROUP, name: 'BDD M2' })),
    delete: vi.fn(() => of(undefined)),
    addMember: vi.fn(() => of(TEST_GROUP)),
    removeMember: vi.fn(() => of(undefined)),
    ...overrides,
  };
  TestBed.configureTestingModule({
    providers: [GroupsStore, { provide: GroupsApi, useValue: api }],
  });
  return { store: TestBed.inject(GroupsStore), api };
}

describe('GroupsStore', () => {
  it('charge mes groupes', () => {
    const { store } = createStore();

    store.loadGroups();

    expect(store.groups()).toEqual([TEST_GROUP]);
    expect(store.isLoadingGroups()).toBe(false);
  });

  it('charge un groupe, la première page de ses fiches et mes amis', () => {
    const { store, api } = createStore();

    store.loadGroup('g1');

    expect(store.group()).toEqual(TEST_GROUP);
    expect(api.listSheets).toHaveBeenCalledWith('g1', 1, GROUP_SHEETS_PAGE_SIZE);
    expect(store.friends()).toEqual([TEST_OTHER_USER]);
  });

  it('indique « Groupe introuvable » pour un groupe inconnu ou dont je ne suis pas membre', () => {
    const { store } = createStore({
      get: vi.fn(() => throwError(() => new HttpErrorResponse({ status: 404 }))),
    });

    store.loadGroup('g1');

    expect(store.groupError()).toBe('Groupe introuvable.');
  });

  it('ajoute un groupe créé à la liste, triée par nom', async () => {
    const { store } = createStore();
    store.loadGroups();

    await firstValueFrom(store.create({ name: 'Algorithmique' }));

    expect(store.groups().map((group) => group.name)).toEqual(['Algorithmique', 'BDD M1']);
  });

  it('retire un membre du groupe affiché', async () => {
    const { store } = createStore();
    store.loadGroup('g1');

    await firstValueFrom(store.removeMember('g1', TEST_OTHER_USER.id));

    expect(store.group()?.members.map((member) => member.id)).not.toContain(TEST_OTHER_USER.id);
  });
});
