import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';

import type { ModerationDecision, ModerationSheet, Paginated, Sheet } from '@studyshare/shared';

import { environment } from '../../../../environments/environment';

/** Appels à /api/moderation/* (voir docs/APIs.md, « Modération »). */
@Injectable({ providedIn: 'root' })
export class ModerationApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/moderation/sheets`;

  listQueue(page: number, limit: number): Observable<Paginated<ModerationSheet>> {
    return this.http.get<Paginated<ModerationSheet>>(this.baseUrl, {
      params: new HttpParams().set('page', page).set('limit', limit),
    });
  }

  decide(sheetId: string, decision: ModerationDecision): Observable<Sheet> {
    return this.http.patch<Sheet>(`${this.baseUrl}/${sheetId}`, { decision });
  }
}
