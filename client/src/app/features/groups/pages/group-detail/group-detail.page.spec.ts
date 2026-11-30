import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { By } from '@angular/platform-browser';
import { provideRouter, Router } from '@angular/router';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';

import type { Group, Paginated, PublicUser, SharedSheet, User } from '@studyshare/shared';

import {
  TEST_GROUP,
  TEST_OTHER_USER,
  TEST_SHEET_SUMMARY,
  TEST_USER,
} from '../../../../../testing/fixtures';
import { AuthStore } from '../../../../core/auth/auth.store';
import { NotificationService } from '../../../../core/notifications/notification.service';
import { MemberPickerComponent } from '../../components/member-picker/member-picker.component';
import { GroupsStore } from '../../data/groups.store';
import { GroupDetailPage } from './group-detail.page';

const SHARED: SharedSheet = {
  ...TEST_SHEET_SUMMARY,
  sharedBy: TEST_OTHER_USER,
  sharedVia: { id: TEST_GROUP.id, name: TEST_GROUP.name },
  sharedAt: '2026-11-30T10:00:00.000Z',
};

interface Options {
  viewer?: User;
  confirm?: boolean;
}

async function createPage({ viewer = TEST_USER, confirm = true }: Options = {}) {
  const store = {
    group: signal<Group | null>(TEST_GROUP),
    groupError: signal<string | null>(null),
    sheets: signal<Paginated<SharedSheet> | null>({
      items: [SHARED],
      page: 1,
      limit: 12,
      total: 1,
    }),
    friends: signal<PublicUser[]>([TEST_OTHER_USER]),
    loadGroup: vi.fn(),
    loadSheets: vi.fn(),
    update: vi.fn(() => of(TEST_GROUP)),
    delete: vi.fn(() => of(undefined)),
    addMember: vi.fn(() => of(TEST_GROUP)),
    removeMember: vi.fn(() => of(undefined)),
  };
  const notifications = { success: vi.fn(), error: vi.fn() };
  TestBed.configureTestingModule({
    imports: [GroupDetailPage],
    providers: [
      provideRouter([]),
      { provide: AuthStore, useValue: { user: signal(viewer) } },
      { provide: NotificationService, useValue: notifications },
      { provide: MatDialog, useValue: { open: () => ({ afterClosed: () => of(confirm) }) } },
    ],
  });
  TestBed.overrideComponent(GroupDetailPage, {
    set: { providers: [{ provide: GroupsStore, useValue: store }] },
  });
  const navigateByUrl = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
  const fixture = TestBed.createComponent(GroupDetailPage);
  fixture.componentRef.setInput('groupId', TEST_GROUP.id);
  await fixture.whenStable();
  return {
    fixture,
    store,
    notifications,
    navigateByUrl,
    element: fixture.nativeElement as HTMLElement,
  };
}

function clickButton(element: HTMLElement, label: string): void {
  Array.from(element.querySelectorAll<HTMLButtonElement>('button'))
    .find((button) =>
      (button.textContent + (button.getAttribute('aria-label') ?? '')).includes(label),
    )
    ?.click();
}

describe('GroupDetailPage', () => {
  it('charge le groupe et affiche ses membres et ses fiches partagées', async () => {
    const { store, element } = await createPage();

    expect(store.loadGroup).toHaveBeenCalledWith(TEST_GROUP.id);
    expect(element.querySelector('h1')?.textContent).toBe('BDD M1');
    const members = Array.from(element.querySelectorAll('.members .name')).map(
      (link) => link.textContent,
    );
    expect(members).toEqual(['lea.martin', 'tom.dupont']);
    expect(element.querySelector('.sheets')?.textContent).toContain('Partagée par tom.dupont');
  });

  it('le créateur ajoute un ami, retire un membre et supprime le groupe', async () => {
    const { fixture, store, navigateByUrl, element } = await createPage();
    const picker = fixture.debugElement.query(By.directive(MemberPickerComponent))
      .componentInstance as MemberPickerComponent;

    picker.add.emit('u3');
    clickButton(element, 'Retirer tom.dupont');
    clickButton(element, 'Supprimer');

    expect(store.addMember).toHaveBeenCalledWith(TEST_GROUP.id, 'u3');
    expect(store.removeMember).toHaveBeenCalledWith(TEST_GROUP.id, TEST_OTHER_USER.id);
    expect(store.delete).toHaveBeenCalledWith(TEST_GROUP.id);
    expect(navigateByUrl).toHaveBeenCalledWith('/groups');
  });

  it('un simple membre peut seulement quitter le groupe', async () => {
    const member: User = { ...TEST_USER, id: TEST_OTHER_USER.id, username: 'tom.dupont' };
    const { store, navigateByUrl, element } = await createPage({ viewer: member });

    expect(element.querySelector('app-member-picker')).toBeNull();
    expect(element.textContent).not.toContain('Supprimer');
    clickButton(element, 'Quitter le groupe');

    expect(store.removeMember).toHaveBeenCalledWith(TEST_GROUP.id, TEST_OTHER_USER.id);
    expect(navigateByUrl).toHaveBeenCalledWith('/groups');
  });

  it('ne fait rien si la confirmation est annulée', async () => {
    const { store, element } = await createPage({ confirm: false });

    clickButton(element, 'Supprimer');

    expect(store.delete).not.toHaveBeenCalled();
  });

  it('affiche « Groupe introuvable »', async () => {
    const { fixture, store, element } = await createPage();
    store.group.set(null);
    store.groupError.set('Groupe introuvable.');
    await fixture.whenStable();

    expect(element.querySelector('h1')?.textContent).toBe('Groupe introuvable.');
  });
});
