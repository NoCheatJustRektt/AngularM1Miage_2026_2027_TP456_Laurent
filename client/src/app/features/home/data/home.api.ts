import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';

import {
  type Paginated,
  RECENT_SHEETS_DEFAULT_LIMIT,
  type SharedSheet,
  type SheetSummary,
} from '@studyshare/shared';

/** Nombre de fiches de la section « Partagées avec moi ». */
export const SHARED_WITH_ME_LIMIT = 6;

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

  /** Les dernières fiches partagées avec moi ou mes groupes (GET /api/sheets/shared-with-me). */
  getSharedWithMe(limit = SHARED_WITH_ME_LIMIT): Observable<Paginated<SharedSheet>> {
    return this.http.get<Paginated<SharedSheet>>(`${environment.apiUrl}/sheets/shared-with-me`, {
      params: new HttpParams().set('limit', limit),
    });
  }
}
