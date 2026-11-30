import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';

import type { Paginated, SheetSearchQuery, SheetSummary } from '@studyshare/shared';

import { environment } from '../../../../environments/environment';

/** Appel à GET /api/sheets/search (voir docs/APIs.md, « Fiches »). */
@Injectable({ providedIn: 'root' })
export class SearchApi {
  private readonly http = inject(HttpClient);

  search(query: SheetSearchQuery): Observable<Paginated<SheetSummary>> {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== '') {
        params = params.set(key, String(value));
      }
    }
    return this.http.get<Paginated<SheetSummary>>(`${environment.apiUrl}/sheets/search`, {
      params,
    });
  }
}
