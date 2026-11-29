import type { Routes } from '@angular/router';

import { guestGuard } from '../../core/auth/guest.guard';

export const AUTH_ROUTES: Routes = [
  {
    path: 'login',
    title: 'Connexion · StudyShare',
    canActivate: [guestGuard],
    loadComponent: () => import('./pages/login/login.page').then((m) => m.LoginPage),
  },
  {
    path: 'register',
    title: 'Inscription · StudyShare',
    canActivate: [guestGuard],
    loadComponent: () => import('./pages/register/register.page').then((m) => m.RegisterPage),
  },
];
