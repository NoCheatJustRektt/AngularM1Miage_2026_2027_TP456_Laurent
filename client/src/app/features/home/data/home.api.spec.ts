import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { TEST_SHEET_SUMMARY } from '../../../../testing/fixtures';
import { HomeApi } from './home.api';

describe('HomeApi', () => {
  let api: HomeApi;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(HomeApi);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
  });

  it('demande les 12 dernières fiches publiques', async () => {
    const response = firstValueFrom(api.getRecentSheets());

    httpTesting.expectOne('/api/sheets/recent?limit=12').flush([TEST_SHEET_SUMMARY]);

    expect(await response).toEqual([TEST_SHEET_SUMMARY]);
  });

  it('demande les 6 dernières fiches partagées avec moi', async () => {
    const page = { items: [], page: 1, limit: 6, total: 0 };
    const response = firstValueFrom(api.getSharedWithMe());

    httpTesting.expectOne('/api/sheets/shared-with-me?limit=6').flush(page);

    expect(await response).toEqual(page);
  });
});
