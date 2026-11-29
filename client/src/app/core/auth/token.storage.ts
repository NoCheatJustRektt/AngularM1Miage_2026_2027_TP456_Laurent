import { Injectable } from '@angular/core';

const TOKEN_KEY = 'studyshare.token';

/**
 * Jeton de session, conservé dans le localStorage du navigateur (voir docs/SECURITE.md).
 * Le stockage peut être indisponible (navigation privée, réglages) : on ne plante jamais.
 */
@Injectable({ providedIn: 'root' })
export class TokenStorage {
  get(): string | null {
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  }

  set(token: string): void {
    try {
      localStorage.setItem(TOKEN_KEY, token);
    } catch {
      // Stockage indisponible : la session durera le temps de la page.
    }
  }

  clear(): void {
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch {
      // Rien à effacer.
    }
  }
}
