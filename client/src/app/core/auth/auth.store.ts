import { HttpErrorResponse } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom, map, type Observable } from 'rxjs';

import type { AuthResponse, LoginRequest, RegisterRequest, User } from '@studyshare/shared';

import { AuthApi } from './auth.api';
import { TokenStorage } from './token.storage';

/** État de la session : utilisateur connecté et jeton. */
@Injectable({ providedIn: 'root' })
export class AuthStore {
  private readonly authApi = inject(AuthApi);
  private readonly tokenStorage = inject(TokenStorage);
  private readonly router = inject(Router);

  private readonly currentUser = signal<User | null>(null);
  private restoration: Promise<void> | undefined;

  readonly user = this.currentUser.asReadonly();
  readonly isAuthenticated = computed(() => this.currentUser() !== null);

  /**
   * Recharge l'utilisateur à partir du jeton enregistré, une seule fois par chargement de page.
   * Les guards l'attendent avant de décider. Un jeton refusé (401) est oublié ; une autre erreur
   * (serveur injoignable) le conserve pour une prochaine tentative.
   */
  restoreSession(): Promise<void> {
    this.restoration ??= this.loadCurrentUser();
    return this.restoration;
  }

  login(credentials: LoginRequest): Observable<User> {
    return this.authApi.login(credentials).pipe(map((response) => this.startSession(response)));
  }

  register(account: RegisterRequest): Observable<User> {
    return this.authApi.register(account).pipe(map((response) => this.startSession(response)));
  }

  /** Remplace l'utilisateur affiché (après une modification du profil). */
  updateUser(user: User): void {
    this.currentUser.set(user);
  }

  /** Ferme la session et renvoie vers la page de connexion. */
  logout(): void {
    this.tokenStorage.clear();
    this.currentUser.set(null);
    void this.router.navigateByUrl('/login');
  }

  private async loadCurrentUser(): Promise<void> {
    if (!this.tokenStorage.get()) {
      return;
    }
    try {
      this.currentUser.set(await firstValueFrom(this.authApi.me()));
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.status === 401) {
        this.tokenStorage.clear();
      }
    }
  }

  private startSession({ token, user }: AuthResponse): User {
    this.tokenStorage.set(token);
    this.currentUser.set(user);
    return user;
  }
}
