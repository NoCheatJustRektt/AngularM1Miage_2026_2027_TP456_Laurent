import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { TEST_SHEET_SUMMARY } from '../../../../testing/fixtures';
import { SearchApi } from './search.api';

describe('SearchApi', () => {
  let api: SearchApi;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(SearchApi);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
  });

  it('envoie seulement les paramètres renseignés', async () => {
    const page = { items: [TEST_SHEET_SUMMARY], page: 2, limit: 20, total: 21 };
    const response = firstValueFrom(
      api.search({ q: 'sql', subject: undefined, level: 'M1', page: 2, limit: 20 }),
    );

    httpTesting.expectOne('/api/sheets/search?q=sql&level=M1&page=2&limit=20').flush(page);

    expect(await response).toEqual(page);
  });
});
