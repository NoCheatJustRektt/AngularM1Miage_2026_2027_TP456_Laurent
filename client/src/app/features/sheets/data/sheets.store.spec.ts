import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom, of, throwError } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { TEST_MY_SHEETS, TEST_SHEET } from '../../../../testing/fixtures';
import { SheetsApi } from './sheets.api';
import { SheetsStore } from './sheets.store';

function setup() {
  const api = {
    listMine: vi.fn(() => of(TEST_MY_SHEETS)),
    getQuota: vi.fn(() => of({ used: 1024, limit: 2048 })),
    get: vi.fn(() => of(TEST_SHEET)),
    changeStatus: vi.fn(() => of({ ...TEST_SHEET, status: 'published' as const })),
    delete: vi.fn(() => of(undefined)),
    removeFile: vi.fn(() => of(TEST_SHEET)),
    getDownloadLink: vi.fn(() => of({ url: '/fichier?signature=abc', expiresAt: '' })),
  };
  TestBed.configureTestingModule({ providers: [{ provide: SheetsApi, useValue: api }] });
  return { store: TestBed.inject(SheetsStore), api };
}

describe('SheetsStore', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('charge l’onglet « Publiées » avec les fiches publiées et signalées', () => {
    const { store, api } = setup();

    store.loadMySheets('published');

    expect(api.listMine).toHaveBeenCalledWith({
      status: ['published', 'reported'],
      page: 1,
      limit: 12,
    });
    expect(store.tab()).toBe('published');
    expect(store.mySheets()).toEqual(TEST_MY_SHEETS.items);
    expect(store.myCounts()).toEqual(TEST_MY_SHEETS.counts);
  });

  it('garde un message d’erreur si la liste ne peut pas être chargée', () => {
    const { store, api } = setup();
    api.listMine.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 0 })));

    store.loadMySheets('drafts');

    expect(store.mySheetsError()).toBe('Impossible de charger vos fiches.');
    expect(store.isLoadingMySheets()).toBe(false);
  });

  it('charge le quota', () => {
    const { store } = setup();

    store.loadQuota();

    expect(store.quota()).toEqual({ used: 1024, limit: 2048 });
  });

  it('charge une fiche, ou indique qu’elle est introuvable', () => {
    const { store, api } = setup();
    store.loadSheet(TEST_SHEET.id);
    expect(store.currentSheet()).toEqual(TEST_SHEET);

    api.get.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404 })));
    store.loadSheet('autre');

    expect(store.currentSheet()).toBeNull();
    expect(store.currentSheetError()).toBe('Fiche introuvable.');
  });

  it('après un changement d’état, met à jour la fiche ouverte et recharge la liste', async () => {
    const { store, api } = setup();
    store.loadMySheets('drafts');

    await firstValueFrom(store.changeStatus(TEST_SHEET.id, 'published'));

    expect(store.currentSheet()?.status).toBe('published');
    expect(api.listMine).toHaveBeenCalledTimes(2);
  });

  it('après une suppression, recharge la liste et le quota', async () => {
    const { store, api } = setup();
    store.loadMySheets('drafts');
    store.loadSheet(TEST_SHEET.id);

    await firstValueFrom(store.delete(TEST_SHEET.id));

    expect(store.currentSheet()).toBeNull();
    expect(api.listMine).toHaveBeenCalledTimes(2);
    expect(api.getQuota).toHaveBeenCalled();
  });

  it('télécharge un fichier à partir du lien temporaire', async () => {
    const { store } = setup();
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);

    await firstValueFrom(store.download(TEST_SHEET.id, 'f1'));

    expect(click).toHaveBeenCalledTimes(1);
  });
});
