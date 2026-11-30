import { BreakpointObserver, type BreakpointState } from '@angular/cdk/layout';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatSidenav } from '@angular/material/sidenav';
import { By } from '@angular/platform-browser';
import { provideRouter, Router } from '@angular/router';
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

@Component({ template: '' })
class EmptyPage {}

async function createShell(isHandset: boolean, user: User = USER) {
  const state: BreakpointState = { matches: isHandset, breakpoints: {} };
  const authStore = { user: signal<User | null>(user), logout: vi.fn() };
  await TestBed.configureTestingModule({
    imports: [ShellComponent],
    providers: [
      // Toute adresse mène à une page vide : on peut naviguer pour tester le menu actif.
      provideRouter([{ path: '**', component: EmptyPage }]),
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

  it('affiche les liens Accueil, Recherche, Mes fiches, Amis et Groupes dans le menu', async () => {
    const { element } = await createShell(false);

    const titles = Array.from(element.querySelectorAll('mat-nav-list a [matListItemTitle]'));
    expect(titles.map((title) => title.textContent?.trim())).toEqual([
      'Accueil',
      'Recherche',
      'Mes fiches',
      'Amis',
      'Groupes',
    ]);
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

  it('ouvre la recherche avec les mots-clés de la recherche rapide, puis vide le champ', async () => {
    const { fixture, element } = await createShell(false);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const input = element.querySelector<HTMLInputElement>('.quick-search input');
    if (!input) throw new Error('recherche rapide absente');

    input.value = '  jointures ';
    input.dispatchEvent(new Event('input'));
    element.querySelector('.quick-search')?.dispatchEvent(new Event('submit'));
    await fixture.whenStable();

    expect(navigate).toHaveBeenCalledWith(['/search'], { queryParams: { q: 'jointures' } });
    expect(input.value).toBe('');
  });

  it('sur téléphone, remplace la recherche rapide par un bouton vers la page Recherche', async () => {
    const { element } = await createShell(true);

    expect(element.querySelector('.quick-search')).toBeNull();
    expect(element.querySelector('a[aria-label="Rechercher"]')?.getAttribute('href')).toBe(
      '/search',
    );
  });

  it('garde l’entrée du menu active sur ses sous-pages, l’accueil seulement sur « / »', async () => {
    const { fixture, element } = await createShell(false);
    const activeLinks = () =>
      Array.from(element.querySelectorAll('mat-nav-list a.mdc-list-item--activated')).map((link) =>
        link.querySelector('[matListItemTitle]')?.textContent?.trim(),
      );

    await TestBed.inject(Router).navigateByUrl('/groups/g1');
    await fixture.whenStable();
    expect(activeLinks()).toEqual(['Groupes']);

    await TestBed.inject(Router).navigateByUrl('/search?q=sql');
    await fixture.whenStable();
    expect(activeLinks()).toEqual(['Recherche']);
  });

  it('ajoute l’entrée « Modération » pour un modérateur seulement', async () => {
    const { element } = await createShell(false, { ...USER, role: 'moderator' });

    const titles = Array.from(element.querySelectorAll('mat-nav-list a [matListItemTitle]')).map(
      (title) => title.textContent?.trim(),
    );
    expect(titles.at(-1)).toBe('Modération');
  });
});
