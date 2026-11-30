import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';

import type { Activity, Paginated } from '@studyshare/shared';

import { environment } from '../../../../environments/environment';

/** Appel à GET /api/activity/feed (voir docs/APIs.md, « Fil d'activité »). */
@Injectable({ providedIn: 'root' })
export class ActivityApi {
  private readonly http = inject(HttpClient);

  getFeed(page: number, limit: number): Observable<Paginated<Activity>> {
    return this.http.get<Paginated<Activity>>(`${environment.apiUrl}/activity/feed`, {
      params: new HttpParams().set('page', page).set('limit', limit),
    });
  }
}
