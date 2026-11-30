import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';

import type {
  CreateGroupRequest,
  Group,
  Paginated,
  PublicUser,
  SharedSheet,
  UpdateGroupRequest,
} from '@studyshare/shared';

import { environment } from '../../../../environments/environment';

/** Appels à /api/groups/* (voir docs/APIs.md, « Groupes »). */
@Injectable({ providedIn: 'root' })
export class GroupsApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/groups`;

  list(): Observable<Group[]> {
    return this.http.get<Group[]>(this.baseUrl);
  }

  get(groupId: string): Observable<Group> {
    return this.http.get<Group>(`${this.baseUrl}/${groupId}`);
  }

  create(request: CreateGroupRequest): Observable<Group> {
    return this.http.post<Group>(this.baseUrl, request);
  }

  update(groupId: string, changes: UpdateGroupRequest): Observable<Group> {
    return this.http.patch<Group>(`${this.baseUrl}/${groupId}`, changes);
  }

  delete(groupId: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${groupId}`);
  }

  addMember(groupId: string, userId: string): Observable<Group> {
    return this.http.post<Group>(`${this.baseUrl}/${groupId}/members`, { userId });
  }

  removeMember(groupId: string, userId: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${groupId}/members/${userId}`);
  }

  listSheets(groupId: string, page: number, limit: number): Observable<Paginated<SharedSheet>> {
    return this.http.get<Paginated<SharedSheet>>(`${this.baseUrl}/${groupId}/sheets`, {
      params: new HttpParams().set('page', page).set('limit', limit),
    });
  }

  /** Mes amis : seuls eux peuvent être ajoutés à un de mes groupes. */
  listFriends(): Observable<PublicUser[]> {
    return this.http.get<PublicUser[]>(`${environment.apiUrl}/friends`);
  }
}
