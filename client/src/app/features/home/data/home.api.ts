import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';

import { RECENT_SHEETS_DEFAULT_LIMIT, type SheetSummary } from '@studyshare/shared';

import { environment } from '../../../../environments/environment';

/** Données de la page d'accueil (voir docs/APIs.md, « Fiches »). */
@Injectable({ providedIn: 'root' })
export class HomeApi {
  private readonly http = inject(HttpClient);

  /** Les dernières fiches publiques publiées (GET /api/sheets/recent). */
  getRecentSheets(limit = RECENT_SHEETS_DEFAULT_LIMIT): Observable<SheetSummary[]> {
    return this.http.get<SheetSummary[]>(`${environment.apiUrl}/sheets/recent`, {
      params: new HttpParams().set('limit', limit),
    });
  }
}
