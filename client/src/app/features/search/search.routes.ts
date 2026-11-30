import type { Routes } from '@angular/router';

export const SEARCH_ROUTES: Routes = [
  {
    path: '',
    title: 'Recherche · StudyShare',
    loadComponent: () => import('./pages/search/search.page').then((m) => m.SearchPage),
  },
];
