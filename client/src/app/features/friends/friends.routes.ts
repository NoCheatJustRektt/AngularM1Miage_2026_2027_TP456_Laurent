import type { Routes } from '@angular/router';

export const FRIENDS_ROUTES: Routes = [
  {
    path: '',
    title: 'Amis · StudyShare',
    loadComponent: () => import('./pages/friends/friends.page').then((m) => m.FriendsPage),
  },
];
