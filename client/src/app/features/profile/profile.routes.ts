import type { Routes } from '@angular/router';

export const PROFILE_ROUTES: Routes = [
  {
    path: '',
    title: 'Mon profil · StudyShare',
    loadComponent: () => import('./pages/my-profile/my-profile.page').then((m) => m.MyProfilePage),
  },
];
