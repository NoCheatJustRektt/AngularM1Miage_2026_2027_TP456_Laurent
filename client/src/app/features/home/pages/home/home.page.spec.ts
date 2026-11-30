import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { type Observable, of, Subject, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';

import type { HealthResponse, Paginated, SharedSheet, SheetSummary } from '@studyshare/shared';

import { TEST_OTHER_USER, TEST_SHEET_SUMMARY } from '../../../../../testing/fixtures';
import { AuthStore } from '../../../../core/auth/auth.store';
import { HealthApi } from '../../../../core/health/health.api';
import { ActivityApi } from '../../../activity/data/activity.api';
import { HomeApi } from '../../data/home.api';
import { HomePage } from './home.page';

async function createPage(
  getHealth: () => Observable<HealthResponse>,
  getRecentSheets: () => Observable<SheetSummary[]> = () => of([]),
  getSharedWithMe: () => Observable<Paginated<SharedSheet>> = () =>
    of({ items: [], page: 1, limit: 6, total: 0 }),
) {
  const healthApi = { getHealth: vi.fn(getHealth) };
  const homeApi = {
    getRecentSheets: vi.fn(getRecentSheets),
    getSharedWithMe: vi.fn(getSharedWithMe),
  };
  await TestBed.configureTestingModule({
    imports: [HomePage],
    providers: [
      provideRouter([]),
      { provide: HealthApi, useValue: healthApi },
      { provide: HomeApi, useValue: homeApi },
      // Le fil d'activité a ses propres tests : ici, un fil vide.
      {
        provide: ActivityApi,
        useValue: { getFeed: () => of({ items: [], page: 1, limit: 10, total: 0 }) },
      },
      { provide: AuthStore, useValue: { user: signal({ username: 'lea.martin' }) } },
    ],
  }).compileComponents();

  const fixture = TestBed.createComponent(HomePage);
  await fixture.whenStable();
  return { fixture, healthApi, homeApi, element: fixture.nativeElement as HTMLElement };
}

function statusText(element: HTMLElement): string {
  return element.querySelector('[role="status"]')?.textContent?.trim() ?? '';
}

describe('HomePage', () => {
  it("accueille l'utilisateur connecté par son nom", async () => {
    const { element } = await createPage(() => of({ status: 'ok', uptime: 1 }));

    expect(element.querySelector('h1')?.textContent).toContain(
      'Bonjour lea.martin, bienvenue sur StudyShare',
    );
  });

  it('indique que la connexion est en cours tant que le serveur n’a pas répondu', async () => {
    const { element } = await createPage(() => new Subject<HealthResponse>());

    expect(statusText(element)).toContain('Connexion au serveur');
  });

  it('indique que le serveur répond', async () => {
    const { element } = await createPage(() => of({ status: 'ok', uptime: 42 }));

    expect(statusText(element)).toContain('Le serveur répond.');
    expect(element.querySelector('button')).toBeNull();
  });

  it('indique que le serveur ne répond pas et propose de réessayer', async () => {
    const { element } = await createPage(() => throwError(() => new Error('hors ligne')));

    expect(statusText(element)).toContain('Le serveur ne répond pas.');
    expect(element.querySelector('button')?.textContent).toContain('Réessayer');
  });

  it('relance la vérification avec le bouton Réessayer', async () => {
    let isServerUp = false;
    const { fixture, element, healthApi } = await createPage(() =>
      isServerUp ? of({ status: 'ok', uptime: 3 }) : throwError(() => new Error('hors ligne')),
    );

    isServerUp = true;
    element.querySelector('button')?.click();
    await fixture.whenStable();

    expect(healthApi.getHealth).toHaveBeenCalledTimes(2);
    expect(statusText(element)).toContain('Le serveur répond.');
  });

  it('affiche les fiches récemment ajoutées et un lien vers toutes les fiches', async () => {
    const { element } = await createPage(
      () => of({ status: 'ok', uptime: 1 }),
      () =>
        of([TEST_SHEET_SUMMARY, { ...TEST_SHEET_SUMMARY, id: 'autre', title: 'Normalisation' }]),
    );

    const recent = element.querySelector('.recent');
    expect(recent?.querySelectorAll('app-sheet-card')).toHaveLength(2);
    expect(recent?.textContent).toContain('Normalisation');
    const seeAll = Array.from(recent?.querySelectorAll('a') ?? []).find((link) =>
      link.textContent?.includes('Voir tout'),
    );
    expect(seeAll?.getAttribute('href')).toBe('/search?sort=recent');
  });

  it('invite à partager une fiche quand aucune fiche publique n’existe', async () => {
    const { element } = await createPage(() => of({ status: 'ok', uptime: 1 }));

    expect(element.querySelector('.recent')?.textContent).toContain(
      "Aucune fiche publique pour l'instant.",
    );
  });

  it('signale que les fiches récentes n’ont pas pu être chargées', async () => {
    const { element } = await createPage(
      () => of({ status: 'ok', uptime: 1 }),
      () => throwError(() => new Error('hors ligne')),
    );

    expect(element.querySelector('.recent [role="alert"]')?.textContent).toContain(
      "n'ont pas pu être chargées",
    );
  });

  it('affiche les fiches partagées avec moi, avec qui les a partagées et par quel groupe', async () => {
    const shared: SharedSheet = {
      ...TEST_SHEET_SUMMARY,
      sharedBy: TEST_OTHER_USER,
      sharedVia: { id: 'g1', name: 'BDD M1' },
      sharedAt: '2026-11-30T10:00:00.000Z',
    };
    const { element } = await createPage(
      () => of({ status: 'ok', uptime: 1 }),
      () => of([]),
      () => of({ items: [shared], page: 1, limit: 6, total: 1 }),
    );

    const section = element.querySelector('.shared');
    expect(section?.querySelectorAll('app-sheet-card')).toHaveLength(1);
    expect(section?.textContent).toContain('Partagée par tom.dupont');
    expect(section?.textContent).toContain('groupe BDD M1');
  });

  it('invite à trouver des amis quand rien n’est partagé avec moi', async () => {
    const { element } = await createPage(() => of({ status: 'ok', uptime: 1 }));

    expect(element.querySelector('.shared')?.textContent).toContain(
      "Aucune fiche partagée avec vous pour l'instant.",
    );
  });

  it('affiche la section « Activité de mes amis »', async () => {
    const { element } = await createPage(() => of({ status: 'ok', uptime: 1 }));

    expect(element.querySelector('.activity h2')?.textContent).toBe('Activité de mes amis');
    expect(element.querySelector('.activity app-activity-feed')).not.toBeNull();
  });
});
