import type { Routes } from '@angular/router';

export const PROFILE_ROUTES: Routes = [
  {
    path: '',
    title: 'Mon profil · StudyShare',
    loadComponent: () => import('./pages/my-profile/my-profile.page').then((m) => m.MyProfilePage),
  },
];

/** Profil d'un autre utilisateur : /users/:userId. */
export const USER_ROUTES: Routes = [
  {
    path: ':userId',
    title: 'Profil · StudyShare',
    loadComponent: () =>
      import('./pages/user-profile/user-profile.page').then((m) => m.UserProfilePage),
  },
];
