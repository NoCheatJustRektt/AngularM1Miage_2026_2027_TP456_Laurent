import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';

import type { CreateShareRequest, Group, PublicUser, Share } from '@studyshare/shared';

import { environment } from '../../../../environments/environment';

/** Partages d'une fiche (voir docs/APIs.md, « Partages ») et destinataires possibles. */
@Injectable({ providedIn: 'root' })
export class SharesApi {
  private readonly http = inject(HttpClient);

  list(sheetId: string): Observable<Share[]> {
    return this.http.get<Share[]>(`${environment.apiUrl}/sheets/${sheetId}/shares`);
  }

  create(sheetId: string, request: CreateShareRequest): Observable<Share> {
    return this.http.post<Share>(`${environment.apiUrl}/sheets/${sheetId}/shares`, request);
  }

  revoke(sheetId: string, shareId: string): Observable<void> {
    return this.http.delete<void>(`${environment.apiUrl}/sheets/${sheetId}/shares/${shareId}`);
  }

  /** Mes amis : destinataires possibles d'un partage direct. */
  listFriends(): Observable<PublicUser[]> {
    return this.http.get<PublicUser[]>(`${environment.apiUrl}/friends`);
  }

  /** Mes groupes : destinataires possibles d'un partage de groupe. */
  listGroups(): Observable<Group[]> {
    return this.http.get<Group[]>(`${environment.apiUrl}/groups`);
  }
}
