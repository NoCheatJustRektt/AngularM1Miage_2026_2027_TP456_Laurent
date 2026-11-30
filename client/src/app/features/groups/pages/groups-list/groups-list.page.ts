import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Router, RouterLink } from '@angular/router';
import { filter, switchMap } from 'rxjs';

import type { CreateGroupRequest } from '@studyshare/shared';

import { AuthStore } from '../../../../core/auth/auth.store';
import { NotificationService } from '../../../../core/notifications/notification.service';
import { EmptyStateComponent } from '../../../../shared/ui/empty-state/empty-state.component';
import { getApiErrorMessage } from '../../../../shared/utils/api-errors';
import { openGroupFormDialog } from '../../components/group-form-dialog/group-form-dialog.component';
import { GroupsStore } from '../../data/groups.store';

/** Page « Groupes » : les groupes dont je fais partie, et la création d'un groupe. */
@Component({
  selector: 'app-groups-list-page',
  imports: [
    EmptyStateComponent,
    MatButtonModule,
    MatCardModule,
    MatIconModule,
    MatProgressSpinnerModule,
    RouterLink,
  ],
  providers: [GroupsStore],
  templateUrl: './groups-list.page.html',
  styleUrl: './groups-list.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GroupsListPage {
  protected readonly store = inject(GroupsStore);
  private readonly dialog = inject(MatDialog);
  private readonly router = inject(Router);
  private readonly notifications = inject(NotificationService);
  private readonly authStore = inject(AuthStore);
  protected readonly myId = computed(() => this.authStore.user()?.id ?? null);

  constructor() {
    this.store.loadGroups();
  }

  protected createGroup(): void {
    openGroupFormDialog(this.dialog, { title: 'Créer un groupe', submitLabel: 'Créer' })
      .pipe(
        filter((request): request is CreateGroupRequest => request !== undefined),
        switchMap((request) => this.store.create(request)),
      )
      .subscribe({
        next: (group) => {
          this.notifications.success(`Groupe « ${group.name} » créé.`);
          void this.router.navigate(['/groups', group.id]);
        },
        error: (error: unknown) =>
          this.notifications.error(getApiErrorMessage(error, "Le groupe n'a pas pu être créé.")),
      });
  }
}
