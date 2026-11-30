import type { Routes } from '@angular/router';

export const GROUPS_ROUTES: Routes = [
  {
    path: '',
    title: 'Groupes · StudyShare',
    loadComponent: () =>
      import('./pages/groups-list/groups-list.page').then((m) => m.GroupsListPage),
  },
  {
    path: ':groupId',
    title: 'Groupe · StudyShare',
    loadComponent: () =>
      import('./pages/group-detail/group-detail.page').then((m) => m.GroupDetailPage),
  },
];
