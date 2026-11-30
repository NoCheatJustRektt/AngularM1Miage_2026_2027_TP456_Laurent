import type { Routes } from '@angular/router';

import { authGuard } from './core/auth/auth.guard';
import { AUTH_ROUTES } from './features/auth/auth.routes';

// Chaque fonctionnalité est chargée à la demande (voir docs/ARCHITECTURE.md, « Front-end »).
export const routes: Routes = [
  // Connexion et inscription : pages plein écran, sans menu. Leurs chemins sont déclarés ici
  // (pas de route vide chargée à la demande, qui capturerait « / » sans rien afficher) ;
  // leurs composants restent chargés à la demande.
  ...AUTH_ROUTES,
  // Tout le reste exige une connexion et s'affiche dans la structure commune (barre + menu).
  {
    path: '',
    // Chargée à la demande, elle aussi : la page de connexion reste légère.
    loadComponent: () =>
      import('./core/layout/shell/shell.component').then((m) => m.ShellComponent),
    canActivate: [authGuard],
    children: [
      {
        path: '',
        loadChildren: () => import('./features/home/home.routes').then((m) => m.HOME_ROUTES),
      },
      {
        path: 'search',
        loadChildren: () => import('./features/search/search.routes').then((m) => m.SEARCH_ROUTES),
      },
      {
        path: 'my-sheets',
        loadChildren: () =>
          import('./features/sheets/sheets.routes').then((m) => m.MY_SHEETS_ROUTES),
      },
      {
        path: 'sheets',
        loadChildren: () => import('./features/sheets/sheets.routes').then((m) => m.SHEETS_ROUTES),
      },
      {
        path: 'friends',
        loadChildren: () =>
          import('./features/friends/friends.routes').then((m) => m.FRIENDS_ROUTES),
      },
      {
        path: 'groups',
        loadChildren: () => import('./features/groups/groups.routes').then((m) => m.GROUPS_ROUTES),
      },
      {
        path: 'moderation',
        loadChildren: () =>
          import('./features/moderation/moderation.routes').then((m) => m.MODERATION_ROUTES),
      },
      {
        path: 'users',
        loadChildren: () => import('./features/profile/profile.routes').then((m) => m.USER_ROUTES),
      },
      {
        path: 'profile',
        loadChildren: () =>
          import('./features/profile/profile.routes').then((m) => m.PROFILE_ROUTES),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
