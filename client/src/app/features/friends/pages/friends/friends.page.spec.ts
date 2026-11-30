import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { MAT_TABS_CONFIG } from '@angular/material/tabs';
import { MatTabGroupHarness } from '@angular/material/tabs/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';

import type { FriendRequest, PublicUser, UserSearchResult } from '@studyshare/shared';

import { TEST_FRIEND_REQUEST, TEST_OTHER_USER } from '../../../../../testing/fixtures';
import { NotificationService } from '../../../../core/notifications/notification.service';
import { UserSearchComponent } from '../../components/user-search/user-search.component';
import { FriendsStore } from '../../data/friends.store';
import { FriendsPage } from './friends.page';

function createFakeStore() {
  return {
    friends: signal<PublicUser[]>([TEST_OTHER_USER]),
    received: signal<FriendRequest[]>([TEST_FRIEND_REQUEST]),
    sent: signal<FriendRequest[]>([]),
    isLoading: signal(false),
    error: signal<string | null>(null),
    searchResults: signal<UserSearchResult[] | null>(null),
    isSearching: signal(false),
    load: vi.fn(),
    search: vi.fn(),
    invite: vi.fn(() => of({ id: 'r1', status: 'pending' })),
    accept: vi.fn(() => of(undefined)),
    decline: vi.fn(() => of(undefined)),
    cancel: vi.fn(() => of(undefined)),
    removeFriend: vi.fn(() => of(undefined)),
  };
}

async function createPage(confirm = true) {
  const store = createFakeStore();
  const notifications = { success: vi.fn(), error: vi.fn() };
  TestBed.configureTestingModule({
    imports: [FriendsPage],
    providers: [
      provideRouter([]),
      // Sans animation : l'environnement de test n'émet pas la fin des transitions CSS.
      { provide: MAT_TABS_CONFIG, useValue: { animationDuration: '0ms' } },
      { provide: NotificationService, useValue: notifications },
      { provide: MatDialog, useValue: { open: () => ({ afterClosed: () => of(confirm) }) } },
    ],
  });
  // Le store est fourni par la page elle-même : on le remplace à ce niveau.
  TestBed.overrideComponent(FriendsPage, {
    set: { providers: [{ provide: FriendsStore, useValue: store }] },
  });
  const fixture = TestBed.createComponent(FriendsPage);
  await fixture.whenStable();
  return { fixture, store, notifications, element: fixture.nativeElement as HTMLElement };
}

function clickButton(element: HTMLElement, label: string): void {
  Array.from(element.querySelectorAll<HTMLButtonElement>('button'))
    .find((button) => button.textContent?.includes(label))
    ?.click();
}

/** Ouvre un onglet par le début de son libellé. */
async function openTab(fixture: Awaited<ReturnType<typeof createPage>>['fixture'], label: string) {
  const tabs = await TestbedHarnessEnvironment.loader(fixture).getHarness(MatTabGroupHarness);
  await tabs.selectTab({ label: new RegExp(`^${label}`) });
  await fixture.whenStable();
}

describe('FriendsPage', () => {
  it('charge mes amis et affiche le nombre d’éléments de chaque onglet', async () => {
    const { store, element } = await createPage();

    expect(store.load).toHaveBeenCalled();
    const tabs = Array.from(element.querySelectorAll('[role="tab"]')).map((tab) =>
      tab.textContent?.trim(),
    );
    expect(tabs).toEqual(['Mes amis (1)', 'Invitations reçues (1)', 'Invitations envoyées (0)']);
    expect(element.querySelector('.name')?.getAttribute('href')).toBe(
      `/users/${TEST_OTHER_USER.id}`,
    );
  });

  it('invite un utilisateur trouvé et confirme par un message', async () => {
    const { fixture, store, notifications } = await createPage();
    const search = fixture.debugElement.query(By.directive(UserSearchComponent))
      .componentInstance as UserSearchComponent;

    search.invite.emit({ ...TEST_OTHER_USER, relation: 'none' });

    expect(store.invite).toHaveBeenCalled();
    expect(notifications.success).toHaveBeenCalledWith('Invitation envoyée à tom.dupont.');
  });

  it('accepte une invitation reçue', async () => {
    const { fixture, store, notifications, element } = await createPage();
    await openTab(fixture, 'Invitations reçues');

    clickButton(element, 'Accepter');

    expect(store.accept).toHaveBeenCalledWith(TEST_FRIEND_REQUEST);
    expect(notifications.success).toHaveBeenCalledWith('Vous êtes maintenant ami avec tom.dupont.');
  });

  it('retire un ami après confirmation', async () => {
    const { store, notifications, element } = await createPage(true);

    clickButton(element, 'Retirer');

    expect(store.removeFriend).toHaveBeenCalledWith(TEST_OTHER_USER);
    expect(notifications.success).toHaveBeenCalled();
  });

  it('ne retire rien si l’utilisateur annule', async () => {
    const { store, element } = await createPage(false);

    clickButton(element, 'Retirer');

    expect(store.removeFriend).not.toHaveBeenCalled();
  });

  it('affiche l’erreur du serveur si une action échoue', async () => {
    const { fixture, store, notifications, element } = await createPage();
    store.decline.mockReturnValue(throwError(() => new Error('hors ligne')));
    await openTab(fixture, 'Invitations reçues');

    clickButton(element, 'Refuser');

    expect(notifications.error).toHaveBeenCalledWith('L’action a échoué. Réessayez.');
  });

  it('invite à chercher des étudiants quand je n’ai pas encore d’amis', async () => {
    const { fixture, store, element } = await createPage();
    store.friends.set([]);
    await fixture.whenStable();

    expect(element.textContent).toContain("Vous n'avez pas encore d'amis.");
  });
});
