import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';

import type { User } from '@studyshare/shared';

import { TEST_USER } from '../../../../../testing/fixtures';
import { AuthStore } from '../../../../core/auth/auth.store';
import { NotificationService } from '../../../../core/notifications/notification.service';
import { UsersApi } from '../../data/users.api';
import { MyProfilePage } from './my-profile.page';

async function createPage() {
  const authStore = { user: signal<User | null>(TEST_USER), updateUser: vi.fn(), logout: vi.fn() };
  const usersApi = {
    updateMe: vi.fn((changes: Partial<User>) => of({ ...TEST_USER, ...changes })),
  };
  const notifications = { success: vi.fn(), error: vi.fn() };
  await TestBed.configureTestingModule({
    imports: [MyProfilePage],
    providers: [
      { provide: AuthStore, useValue: authStore },
      { provide: UsersApi, useValue: usersApi },
      { provide: NotificationService, useValue: notifications },
    ],
  }).compileComponents();

  const fixture = TestBed.createComponent(MyProfilePage);
  await fixture.whenStable();
  const element = fixture.nativeElement as HTMLElement;

  async function editProgramAndSave(program: string) {
    const input = element.querySelector<HTMLInputElement>('input[formControlName="program"]');
    if (!input) throw new Error('Champ filière introuvable');
    input.value = program;
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    element.querySelector<HTMLButtonElement>('button[type="submit"]')?.click();
    await fixture.whenStable();
  }

  return { fixture, element, authStore, usersApi, notifications, editProgramAndSave };
}

describe('MyProfilePage', () => {
  it('affiche le nom, l’e-mail, la date d’inscription et l’espace utilisé', async () => {
    const { element } = await createPage();

    expect(element.textContent).toContain('lea.martin');
    expect(element.textContent).toContain('lea@example.net');
    expect(element.textContent).toContain('04/11/2026');
    expect(element.textContent).toContain('5,0 Mo');
  });

  it('préremplit le formulaire avec le profil actuel', async () => {
    const { element } = await createPage();

    const program = element.querySelector<HTMLInputElement>('input[formControlName="program"]');
    expect(program?.value).toBe('MIAGE');
  });

  it('désactive « Enregistrer » tant que rien n’a changé', async () => {
    const { element } = await createPage();

    expect(element.querySelector<HTMLButtonElement>('button[type="submit"]')?.disabled).toBe(true);
  });

  it('enregistre les modifications et met à jour la session', async () => {
    const { authStore, usersApi, notifications, editProgramAndSave } = await createPage();

    await editProgramAndSave('Informatique');

    expect(usersApi.updateMe).toHaveBeenCalledWith({
      program: 'Informatique',
      level: 'M1',
      bio: '',
    });
    expect(authStore.updateUser).toHaveBeenCalledWith(
      expect.objectContaining({ program: 'Informatique' }),
    );
    expect(notifications.success).toHaveBeenCalledWith('Profil enregistré.');
  });

  it('prévient si l’enregistrement échoue', async () => {
    const { usersApi, notifications, editProgramAndSave } = await createPage();
    usersApi.updateMe.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 0 })));

    await editProgramAndSave('Informatique');

    expect(notifications.error).toHaveBeenCalledWith("Le profil n'a pas pu être enregistré.");
  });

  it('se déconnecte avec le bouton prévu', async () => {
    const { element, authStore } = await createPage();

    element.querySelector<HTMLButtonElement>('button.logout')?.click();

    expect(authStore.logout).toHaveBeenCalled();
  });
});
