import { BreakpointObserver, type BreakpointState } from '@angular/cdk/layout';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatSidenav } from '@angular/material/sidenav';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';

import type { User } from '@studyshare/shared';

import { AuthStore } from '../../auth/auth.store';
import { ShellComponent } from './shell.component';

const USER: User = {
  id: 'u1',
  username: 'lea.martin',
  email: 'lea@example.net',
  role: 'user',
  program: null,
  level: null,
  bio: null,
  storageUsed: 0,
  createdAt: '2026-11-04T10:00:00.000Z',
};

async function createShell(isHandset: boolean) {
  const state: BreakpointState = { matches: isHandset, breakpoints: {} };
  const authStore = { user: signal<User | null>(USER), logout: vi.fn() };
  await TestBed.configureTestingModule({
    imports: [ShellComponent],
    providers: [
      provideRouter([]),
      { provide: BreakpointObserver, useValue: { observe: () => of(state) } },
      { provide: AuthStore, useValue: authStore },
    ],
  }).compileComponents();

  const fixture = TestBed.createComponent(ShellComponent);
  await fixture.whenStable();
  const element = fixture.nativeElement as HTMLElement;
  const sidenav = fixture.debugElement.query(By.directive(MatSidenav))
    .componentInstance as MatSidenav;
  return { fixture, element, sidenav, authStore };
}

describe('ShellComponent', () => {
  it('affiche le nom de l’application avec un lien vers l’accueil', async () => {
    const { element } = await createShell(false);

    const brand = element.querySelector<HTMLAnchorElement>('.brand');
    expect(brand?.textContent).toContain('StudyShare');
    expect(brand?.getAttribute('href')).toBe('/');
  });

  it('affiche le lien Accueil dans le menu', async () => {
    const { element } = await createShell(false);

    const titles = Array.from(element.querySelectorAll('mat-nav-list a [matListItemTitle]'));
    expect(titles.map((title) => title.textContent?.trim())).toEqual(['Accueil', 'Mes fiches']);
    expect(element.querySelector('mat-nav-list a')?.getAttribute('href')).toBe('/');
  });

  it('garde le menu ouvert sur ordinateur, sans bouton ☰', async () => {
    const { element, sidenav } = await createShell(false);

    expect(sidenav.mode).toBe('side');
    expect(sidenav.opened).toBe(true);
    expect(element.querySelector('button[aria-label="Ouvrir ou fermer le menu"]')).toBeNull();
  });

  it('sur téléphone, ferme le menu et l’ouvre avec le bouton ☰', async () => {
    const { fixture, element, sidenav } = await createShell(true);
    expect(sidenav.mode).toBe('over');
    expect(sidenav.opened).toBe(false);

    element
      .querySelector<HTMLButtonElement>('button[aria-label="Ouvrir ou fermer le menu"]')
      ?.click();
    await fixture.whenStable();

    expect(sidenav.opened).toBe(true);
  });

  it("affiche le nom de l'utilisateur connecté", async () => {
    const { element } = await createShell(false);

    expect(element.querySelector('.user-button')?.textContent).toContain('lea.martin');
  });

  it('propose « Mon profil » et « Se déconnecter » dans le menu du compte', async () => {
    const { fixture, element, authStore } = await createShell(false);

    element.querySelector<HTMLButtonElement>('.user-button')?.click();
    await fixture.whenStable();
    const items = Array.from(document.querySelectorAll<HTMLElement>('[mat-menu-item]'));

    expect(items.map((item) => item.textContent?.trim())).toEqual([
      'personMon profil',
      'logoutSe déconnecter',
    ]);
    items[1]?.click();
    expect(authStore.logout).toHaveBeenCalled();
  });
});
