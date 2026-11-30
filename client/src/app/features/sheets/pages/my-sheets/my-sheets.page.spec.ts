import { HttpErrorResponse } from '@angular/common/http';
import { computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';

import type { MySheetsResponse, QuotaResponse } from '@studyshare/shared';

import { TEST_MY_SHEETS, TEST_SHEET } from '../../../../../testing/fixtures';
import { NotificationService } from '../../../../core/notifications/notification.service';
import { type MySheetsTab, SheetsStore } from '../../data/sheets.store';
import { MySheetsPage } from './my-sheets.page';

function createFakeStore(response: MySheetsResponse) {
  const tab = signal<MySheetsTab>('drafts');
  const state = signal(response);
  return {
    tab,
    mySheets: computed(() => state().items),
    myCounts: computed(() => state().counts),
    myTotal: computed(() => state().total),
    myPage: computed(() => state().page),
    isLoadingMySheets: signal(false),
    mySheetsError: signal<string | null>(null),
    quota: signal<QuotaResponse | null>({ used: 5 * 1024 * 1024, limit: 50 * 1024 * 1024 }),
    loadMySheets: vi.fn((next: MySheetsTab) => tab.set(next)),
    loadQuota: vi.fn(),
    changeStatus: vi.fn(() => of(TEST_SHEET)),
    delete: vi.fn(() => of(undefined)),
    setResponse: (next: MySheetsResponse) => state.set(next),
  };
}

async function createPage(response = TEST_MY_SHEETS, confirm = true) {
  const store = createFakeStore(response);
  const notifications = { success: vi.fn(), error: vi.fn() };
  const dialog = { open: vi.fn(() => ({ afterClosed: () => of(confirm) })) };
  await TestBed.configureTestingModule({
    imports: [MySheetsPage],
    providers: [
      provideRouter([]),
      { provide: SheetsStore, useValue: store },
      { provide: NotificationService, useValue: notifications },
      { provide: MatDialog, useValue: dialog },
    ],
  }).compileComponents();
  const fixture = TestBed.createComponent(MySheetsPage);
  await fixture.whenStable();
  return { fixture, store, notifications, dialog, element: fixture.nativeElement as HTMLElement };
}

function clickButton(element: HTMLElement, label: string): void {
  Array.from(element.querySelectorAll<HTMLButtonElement>('button'))
    .find((button) => button.textContent?.includes(label))
    ?.click();
}

describe('MySheetsPage', () => {
  it('charge mes brouillons et mon espace utilisé à l’ouverture', async () => {
    const { store, element } = await createPage();

    expect(store.loadMySheets).toHaveBeenCalledWith('drafts');
    expect(store.loadQuota).toHaveBeenCalled();
    expect(element.textContent).toContain('Espace utilisé : 5,0 Mo sur 50,0 Mo');
  });

  it('indique le nombre de fiches de chaque onglet (les signalées avec les publiées)', async () => {
    const { element } = await createPage();

    const tabs = Array.from(element.querySelectorAll('[role="tab"]')).map((tab) =>
      tab.textContent?.trim(),
    );
    expect(tabs).toEqual(['Brouillons (1)', 'Publiées (3)', 'Archivées (0)']);
  });

  it('affiche une carte par fiche avec ses actions', async () => {
    const { element } = await createPage();

    expect(element.querySelectorAll('app-sheet-card')).toHaveLength(1);
    expect(element.textContent).toContain('Jointures SQL');
    expect(element.textContent).toContain('Publier');
  });

  it('propose de créer une première fiche quand il n’y a aucun brouillon', async () => {
    const { element } = await createPage({ ...TEST_MY_SHEETS, items: [], total: 0 });

    expect(element.textContent).toContain("Vous n'avez aucun brouillon.");
    expect(element.textContent).toContain('Créer ma première fiche');
  });

  it('publie une fiche et confirme par un message', async () => {
    const { element, store, notifications } = await createPage();

    clickButton(element, 'Publier');

    expect(store.changeStatus).toHaveBeenCalledWith(TEST_SHEET.id, 'published');
    expect(notifications.success).toHaveBeenCalledWith('Fiche publiée.');
  });

  it('affiche l’erreur du serveur si le changement d’état est refusé', async () => {
    const { element, store, notifications } = await createPage();
    store.changeStatus.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 409,
            error: { error: { code: 'INVALID_TRANSITION', message: 'Transition impossible.' } },
          }),
      ),
    );

    clickButton(element, 'Publier');

    expect(notifications.error).toHaveBeenCalledWith('Transition impossible.');
  });

  it('supprime une fiche après confirmation', async () => {
    const { element, store, dialog, notifications } = await createPage();

    clickButton(element, 'Supprimer');

    expect(dialog.open).toHaveBeenCalled();
    expect(store.delete).toHaveBeenCalledWith(TEST_SHEET.id);
    expect(notifications.success).toHaveBeenCalledWith('Fiche supprimée.');
  });

  it('ne supprime rien si l’utilisateur annule', async () => {
    const { element, store } = await createPage(TEST_MY_SHEETS, false);

    clickButton(element, 'Supprimer');

    expect(store.delete).not.toHaveBeenCalled();
  });
});
