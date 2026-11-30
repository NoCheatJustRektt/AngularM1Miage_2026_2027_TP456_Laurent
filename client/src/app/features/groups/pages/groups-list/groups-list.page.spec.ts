import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { provideRouter, Router } from '@angular/router';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';

import type { Group } from '@studyshare/shared';

import { TEST_GROUP, TEST_USER } from '../../../../../testing/fixtures';
import { AuthStore } from '../../../../core/auth/auth.store';
import { NotificationService } from '../../../../core/notifications/notification.service';
import { GroupsStore } from '../../data/groups.store';
import { GroupsListPage } from './groups-list.page';

async function createPage(groups: Group[] = [TEST_GROUP], dialogResult: unknown = undefined) {
  const store = {
    groups: signal(groups),
    isLoadingGroups: signal(false),
    groupsError: signal<string | null>(null),
    loadGroups: vi.fn(),
    create: vi.fn(() => of({ ...TEST_GROUP, id: 'g2', name: 'Algorithmique' })),
  };
  const notifications = { success: vi.fn(), error: vi.fn() };
  TestBed.configureTestingModule({
    imports: [GroupsListPage],
    providers: [
      provideRouter([]),
      { provide: AuthStore, useValue: { user: signal(TEST_USER) } },
      { provide: NotificationService, useValue: notifications },
      { provide: MatDialog, useValue: { open: () => ({ afterClosed: () => of(dialogResult) }) } },
    ],
  });
  TestBed.overrideComponent(GroupsListPage, {
    set: { providers: [{ provide: GroupsStore, useValue: store }] },
  });
  const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  const fixture = TestBed.createComponent(GroupsListPage);
  await fixture.whenStable();
  return { store, notifications, navigate, element: fixture.nativeElement as HTMLElement };
}

describe('GroupsListPage', () => {
  it('affiche mes groupes avec leur nombre de membres et un lien', async () => {
    const { store, element } = await createPage();

    expect(store.loadGroups).toHaveBeenCalled();
    const link = element.querySelector<HTMLAnchorElement>('.name');
    expect(link?.textContent).toBe('BDD M1');
    expect(link?.getAttribute('href')).toBe(`/groups/${TEST_GROUP.id}`);
    expect(element.textContent).toContain('2 membres');
    expect(element.textContent).toContain("vous l'avez créé");
  });

  it('crée un groupe puis ouvre sa page', async () => {
    const { store, notifications, navigate, element } = await createPage([], {
      name: 'Algorithmique',
      description: null,
    });

    element.querySelector('button')?.click();

    expect(store.create).toHaveBeenCalledWith({ name: 'Algorithmique', description: null });
    expect(notifications.success).toHaveBeenCalledWith('Groupe « Algorithmique » créé.');
    expect(navigate).toHaveBeenCalledWith(['/groups', 'g2']);
  });

  it('ne crée rien si la fenêtre est fermée sans valider', async () => {
    const { store, element } = await createPage([], undefined);

    element.querySelector('button')?.click();

    expect(store.create).not.toHaveBeenCalled();
  });

  it('explique à quoi servent les groupes quand je n’en ai aucun', async () => {
    const { element } = await createPage([]);

    expect(element.textContent).toContain("Vous ne faites partie d'aucun groupe.");
  });
});
