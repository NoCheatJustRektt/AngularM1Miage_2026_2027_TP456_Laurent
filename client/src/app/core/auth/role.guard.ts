import { inject } from '@angular/core';
import { type CanActivateFn, Router } from '@angular/router';

import type { UserRole } from '@studyshare/shared';

import { AuthStore } from './auth.store';

/**
 * Réserve une route à un rôle (modérateur). Les autres repartent vers l'accueil.
 * Ce n'est qu'un confort : l'API vérifie elle-même le rôle à chaque requête.
 */
export function roleGuard(role: UserRole): CanActivateFn {
  return async () => {
    const authStore = inject(AuthStore);
    const router = inject(Router);

    await authStore.restoreSession();
    return authStore.user()?.role === role ? true : router.createUrlTree(['/']);
  };
}
