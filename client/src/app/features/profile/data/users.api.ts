import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';

import type {
  FriendRequestResponse,
  Paginated,
  SheetSummary,
  UpdateProfileRequest,
  User,
  UserProfile,
} from '@studyshare/shared';

import { environment } from '../../../../environments/environment';

/** Appels à /api/users/* (voir docs/APIs.md, « Utilisateurs »). */
@Injectable({ providedIn: 'root' })
export class UsersApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/users`;

  updateMe(changes: UpdateProfileRequest): Observable<User> {
    return this.http.patch<User>(`${this.baseUrl}/me`, changes);
  }

  /** Profil d'un autre utilisateur, avec notre lien. */
  getProfile(userId: string): Observable<UserProfile> {
    return this.http.get<UserProfile>(`${this.baseUrl}/${userId}`);
  }

  /** Les fiches de cet utilisateur que je peux voir. */
  getUserSheets(userId: string, page: number, limit: number): Observable<Paginated<SheetSummary>> {
    return this.http.get<Paginated<SheetSummary>>(`${this.baseUrl}/${userId}/sheets`, {
      params: new HttpParams().set('page', page).set('limit', limit),
    });
  }

  /** Invite cet utilisateur depuis son profil (accepte directement s'il m'avait invité). */
  sendFriendRequest(userId: string): Observable<FriendRequestResponse> {
    return this.http.post<FriendRequestResponse>(`${environment.apiUrl}/friends/requests`, {
      userId,
    });
  }
}
