import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { RouterLink } from '@angular/router';

import type { ActivityType } from '@studyshare/shared';

import { AuthStore } from '../../../../core/auth/auth.store';
import { EmptyStateComponent } from '../../../../shared/ui/empty-state/empty-state.component';
import { ActivityStore } from '../../data/activity.store';

const ICONS: Record<ActivityType, string> = {
  'sheet.published': 'description',
  'friendship.accepted': 'people',
  'group.member_added': 'group_add',
};

/** Fil d'activité de mes amis (page d'accueil) : fiches publiées, nouveaux amis, groupes. */
@Component({
  selector: 'app-activity-feed',
  imports: [
    DatePipe,
    EmptyStateComponent,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
    RouterLink,
  ],
  providers: [ActivityStore],
  templateUrl: './activity-feed.component.html',
  styleUrl: './activity-feed.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ActivityFeedComponent {
  protected readonly store = inject(ActivityStore);
  private readonly authStore = inject(AuthStore);

  protected readonly icons = ICONS;
  protected readonly myId = computed(() => this.authStore.user()?.id ?? null);

  constructor() {
    this.store.load();
  }
}
