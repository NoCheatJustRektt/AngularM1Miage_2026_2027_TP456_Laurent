import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { type Observable, of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';

import type { Paginated, SheetSummary, UserProfile } from '@studyshare/shared';

import { TEST_SHEET_SUMMARY, TEST_USER_PROFILE } from '../../../../../testing/fixtures';
import { NotificationService } from '../../../../core/notifications/notification.service';
import { UsersApi } from '../../data/users.api';
import { USER_SHEETS_PAGE_SIZE, UserProfilePage } from './user-profile.page';

const SHEETS: Paginated<SheetSummary> = {
  items: [TEST_SHEET_SUMMARY],
  page: 1,
  limit: USER_SHEETS_PAGE_SIZE,
  total: 1,
};

async function createPage(getProfile: () => Observable<UserProfile> = () => of(TEST_USER_PROFILE)) {
  const api = {
    getProfile: vi.fn(getProfile),
    getUserSheets: vi.fn(() => of(SHEETS)),
    sendFriendRequest: vi.fn(() => of({ id: 'r1', status: 'pending' })),
  };
  const notifications = { success: vi.fn(), error: vi.fn() };
  TestBed.configureTestingModule({
    imports: [UserProfilePage],
    providers: [
      provideRouter([]),
      { provide: UsersApi, useValue: api },
      { provide: NotificationService, useValue: notifications },
    ],
  });
  const fixture = TestBed.createComponent(UserProfilePage);
  fixture.componentRef.setInput('userId', TEST_USER_PROFILE.id);
  await fixture.whenStable();
  return { fixture, api, notifications, element: fixture.nativeElement as HTMLElement };
}

describe('UserProfilePage', () => {
  it('affiche le profil, ses études, sa présentation et ses fiches', async () => {
    const { api, element } = await createPage();

    expect(api.getProfile).toHaveBeenCalledWith(TEST_USER_PROFILE.id);
    expect(api.getUserSheets).toHaveBeenCalledWith(TEST_USER_PROFILE.id, 1, USER_SHEETS_PAGE_SIZE);
    expect(element.querySelector('h1')?.textContent).toBe('tom.dupont');
    expect(element.textContent).toContain('MIAGE · Master 2');
    expect(element.textContent).toContain('Passionné de bases de données.');
    expect(element.textContent).toContain('3 fiches publiques');
    expect(element.querySelectorAll('app-sheet-card')).toHaveLength(1);
  });

  it('invite l’utilisateur : le bouton devient « Invitation envoyée »', async () => {
    const { fixture, api, notifications, element } = await createPage();

    element.querySelector<HTMLButtonElement>('app-relation-button button')?.click();
    await fixture.whenStable();

    expect(api.sendFriendRequest).toHaveBeenCalledWith(TEST_USER_PROFILE.id);
    expect(notifications.success).toHaveBeenCalledWith('Invitation envoyée à tom.dupont.');
    expect(element.textContent).toContain('Invitation envoyée');
  });

  it('propose de modifier mon profil sur ma propre page', async () => {
    const { element } = await createPage(() => of({ ...TEST_USER_PROFILE, relation: 'self' }));

    expect(element.querySelector('app-relation-button')).toBeNull();
    expect(element.querySelector('a[href="/profile"]')?.textContent).toContain(
      'Modifier mon profil',
    );
  });

  it('affiche « Utilisateur introuvable » pour un compte inconnu', async () => {
    const { element } = await createPage(() =>
      throwError(() => new HttpErrorResponse({ status: 404 })),
    );

    expect(element.querySelector('h1')?.textContent).toBe('Utilisateur introuvable');
  });

  it('signale une autre erreur de chargement', async () => {
    const { element } = await createPage(() =>
      throwError(() => new HttpErrorResponse({ status: 0 })),
    );

    expect(element.querySelector('[role="alert"]')?.textContent).toContain(
      "n'a pas pu être chargé",
    );
  });
});
