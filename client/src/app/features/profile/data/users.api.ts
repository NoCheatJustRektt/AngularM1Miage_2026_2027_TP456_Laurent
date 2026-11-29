import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';

import type { UpdateProfileRequest, User } from '@studyshare/shared';

import { environment } from '../../../../environments/environment';

/** Appels à /api/users/* (voir docs/APIs.md, « Utilisateurs »). */
@Injectable({ providedIn: 'root' })
export class UsersApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/users`;

  updateMe(changes: UpdateProfileRequest): Observable<User> {
    return this.http.patch<User>(`${this.baseUrl}/me`, changes);
  }
}
