import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';

import type {
  FriendRequest,
  FriendRequestAction,
  FriendRequestDirection,
  FriendRequestResponse,
  PublicUser,
  UserSearchResult,
} from '@studyshare/shared';

import { environment } from '../../../../environments/environment';

/** Appels à /api/friends/* et à la recherche d'utilisateurs (voir docs/APIs.md, « Amis »). */
@Injectable({ providedIn: 'root' })
export class FriendsApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/friends`;

  listFriends(): Observable<PublicUser[]> {
    return this.http.get<PublicUser[]>(this.baseUrl);
  }

  listRequests(direction: FriendRequestDirection): Observable<FriendRequest[]> {
    return this.http.get<FriendRequest[]>(`${this.baseUrl}/requests`, {
      params: new HttpParams().set('direction', direction),
    });
  }

  /** Invite un utilisateur ; accepte directement s'il m'avait déjà invité. */
  sendRequest(userId: string): Observable<FriendRequestResponse> {
    return this.http.post<FriendRequestResponse>(`${this.baseUrl}/requests`, { userId });
  }

  respond(requestId: string, action: FriendRequestAction): Observable<FriendRequestResponse> {
    return this.http.patch<FriendRequestResponse>(`${this.baseUrl}/requests/${requestId}`, {
      action,
    });
  }

  cancel(requestId: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/requests/${requestId}`);
  }

  removeFriend(userId: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${userId}`);
  }

  searchUsers(query: string): Observable<UserSearchResult[]> {
    return this.http.get<UserSearchResult[]>(`${environment.apiUrl}/users/search`, {
      params: new HttpParams().set('q', query),
    });
  }
}
