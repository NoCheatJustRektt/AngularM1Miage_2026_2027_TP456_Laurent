import type { Routes } from '@angular/router';

import { roleGuard } from '../../core/auth/role.guard';

export const MODERATION_ROUTES: Routes = [
  {
    path: '',
    title: 'Modération · StudyShare',
    canActivate: [roleGuard('moderator')],
    loadComponent: () =>
      import('./pages/moderation-queue/moderation-queue.page').then((m) => m.ModerationQueuePage),
  },
];
