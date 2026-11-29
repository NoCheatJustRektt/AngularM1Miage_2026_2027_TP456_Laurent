import { provideHttpClient } from '@angular/common/http';
import { HttpEventType } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom, toArray } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { createTestFile, TEST_MY_SHEETS, TEST_SHEET } from '../../../../testing/fixtures';
import { SheetsApi } from './sheets.api';

describe('SheetsApi', () => {
  let api: SheetsApi;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(SheetsApi);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
  });

  it('liste mes fiches avec les états et la pagination demandés', async () => {
    const response = firstValueFrom(
      api.listMine({ status: ['published', 'reported'], page: 2, limit: 12 }),
    );

    httpTesting
      .expectOne('/api/sheets/mine?page=2&limit=12&status=published,reported')
      .flush(TEST_MY_SHEETS);

    expect(await response).toEqual(TEST_MY_SHEETS);
  });

  it('envoie la fiche et ses fichiers en multipart, puis signale l’avancement', async () => {
    const events = firstValueFrom(
      api
        .create(
          { title: 'Jointures SQL', subject: 'computer-science', level: 'M1', tags: ['sql'] },
          [createTestFile('cours.pdf')],
        )
        .pipe(toArray()),
    );

    const request = httpTesting.expectOne('/api/sheets');
    const body = request.request.body as FormData;
    expect(request.request.method).toBe('POST');
    expect(body.get('title')).toBe('Jointures SQL');
    expect(body.get('tags')).toBe('["sql"]');
    expect((body.get('files') as File).name).toBe('cours.pdf');
    request.event({ type: HttpEventType.UploadProgress, loaded: 50, total: 100 });
    request.flush(TEST_SHEET);

    expect(await events).toEqual([
      { type: 'progress', percent: 50 },
      { type: 'done', sheet: TEST_SHEET },
    ]);
  });

  it('change l’état d’une fiche', async () => {
    const response = firstValueFrom(api.changeStatus(TEST_SHEET.id, 'published'));

    const request = httpTesting.expectOne(`/api/sheets/${TEST_SHEET.id}/status`);
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({ status: 'published' });
    request.flush(TEST_SHEET);
    await response;
  });

  it('demande un lien de téléchargement et le quota', async () => {
    const link = firstValueFrom(api.getDownloadLink(TEST_SHEET.id, 'f1'));
    const quota = firstValueFrom(api.getQuota());

    httpTesting
      .expectOne(`/api/sheets/${TEST_SHEET.id}/files/f1/download`)
      .flush({ url: '/fichier', expiresAt: '2026-11-30T00:00:00.000Z' });
    httpTesting.expectOne('/api/users/me/quota').flush({ used: 10, limit: 100 });

    expect((await link).url).toBe('/fichier');
    expect(await quota).toEqual({ used: 10, limit: 100 });
  });
});
