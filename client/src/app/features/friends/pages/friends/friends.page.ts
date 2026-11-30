import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTabsModule } from '@angular/material/tabs';
import { RouterLink } from '@angular/router';
import { filter, type Observable, switchMap } from 'rxjs';

import type { FriendRequest, PublicUser, UserSearchResult } from '@studyshare/shared';

import { NotificationService } from '../../../../core/notifications/notification.service';
import { openConfirmDialog } from '../../../../shared/ui/confirm-dialog/confirm-dialog.component';
import { EmptyStateComponent } from '../../../../shared/ui/empty-state/empty-state.component';
import { getApiErrorMessage } from '../../../../shared/utils/api-errors';
import { describeStudies } from '../../../../shared/utils/labels';
import { UserSearchComponent } from '../../components/user-search/user-search.component';
import { FriendsStore } from '../../data/friends.store';

/** Page « Amis » : trouver des étudiants, mes amis, mes invitations reçues et envoyées. */
@Component({
  selector: 'app-friends-page',
  imports: [
    EmptyStateComponent,
    MatButtonModule,
    MatCardModule,
    MatIconModule,
    MatProgressSpinnerModule,
    MatTabsModule,
    RouterLink,
    UserSearchComponent,
  ],
  providers: [FriendsStore],
  templateUrl: './friends.page.html',
  styleUrl: './friends.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FriendsPage {
  protected readonly store = inject(FriendsStore);
  private readonly notifications = inject(NotificationService);
  private readonly dialog = inject(MatDialog);

  /** Identifiant de l'utilisateur ou de l'invitation en cours de traitement. */
  protected readonly busyId = signal<string | null>(null);
  protected readonly describe = describeStudies;

  constructor() {
    this.store.load();
  }

  protected invite(user: UserSearchResult): void {
    // S'il m'avait déjà invité, l'invitation en retour nous rend amis directement.
    this.run(user.id, this.store.invite(user), (response) =>
      response.status === 'accepted'
        ? `Vous êtes maintenant ami avec ${user.username}.`
        : `Invitation envoyée à ${user.username}.`,
    );
  }

  protected accept(request: FriendRequest): void {
    this.run(
      request.id,
      this.store.accept(request),
      () => `Vous êtes maintenant ami avec ${request.user.username}.`,
    );
  }

  protected decline(request: FriendRequest): void {
    this.run(request.id, this.store.decline(request), () => 'Invitation refusée.');
  }

  protected cancel(request: FriendRequest): void {
    this.run(request.id, this.store.cancel(request), () => 'Invitation annulée.');
  }

  protected removeFriend(friend: PublicUser): void {
    openConfirmDialog(this.dialog, {
      title: `Retirer ${friend.username} de vos amis ?`,
      message: 'Vous pourrez l’inviter à nouveau plus tard.',
      confirmLabel: 'Retirer',
    })
      .pipe(
        filter((confirmed) => confirmed),
        switchMap(() => {
          this.busyId.set(friend.id);
          return this.store.removeFriend(friend);
        }),
      )
      .subscribe({
        next: () => {
          this.busyId.set(null);
          this.notifications.success(`${friend.username} ne fait plus partie de vos amis.`);
        },
        error: (error: unknown) => this.fail(error),
      });
  }

  /** Lance une action, désactive son bouton pendant l'appel, puis affiche le résultat. */
  private run<T>(id: string, action: Observable<T>, successMessage: (result: T) => string): void {
    this.busyId.set(id);
    action.subscribe({
      next: (result) => {
        this.busyId.set(null);
        this.notifications.success(successMessage(result));
      },
      error: (error: unknown) => this.fail(error),
    });
  }

  private fail(error: unknown): void {
    this.busyId.set(null);
    this.notifications.error(getApiErrorMessage(error, 'L’action a échoué. Réessayez.'));
  }
}
