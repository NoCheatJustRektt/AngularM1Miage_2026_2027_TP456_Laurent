import { inject } from '@angular/core';
import { type CanActivateFn, Router } from '@angular/router';

import { AuthStore } from './auth.store';

/** Pages de connexion et d'inscription : un utilisateur déjà connecté est renvoyé à l'accueil. */
export const guestGuard: CanActivateFn = async () => {
  const authStore = inject(AuthStore);
  const router = inject(Router);

  await authStore.restoreSession();
  return authStore.isAuthenticated() ? router.createUrlTree(['/']) : true;
};
