import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatPaginatorModule, type PageEvent } from '@angular/material/paginator';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Router, RouterLink } from '@angular/router';
import { filter, type Observable, switchMap } from 'rxjs';

import type { CreateGroupRequest, PublicUser } from '@studyshare/shared';

import { AuthStore } from '../../../../core/auth/auth.store';
import { NotificationService } from '../../../../core/notifications/notification.service';
import { openConfirmDialog } from '../../../../shared/ui/confirm-dialog/confirm-dialog.component';
import { EmptyStateComponent } from '../../../../shared/ui/empty-state/empty-state.component';
import { SheetCardComponent } from '../../../../shared/ui/sheet-card/sheet-card.component';
import { getApiErrorMessage } from '../../../../shared/utils/api-errors';
import { describeStudies } from '../../../../shared/utils/labels';
import { openGroupFormDialog } from '../../components/group-form-dialog/group-form-dialog.component';
import { MemberPickerComponent } from '../../components/member-picker/member-picker.component';
import { GROUP_SHEETS_PAGE_SIZE, GroupsStore } from '../../data/groups.store';

/** Détail d'un groupe (/groups/:groupId) : membres, fiches partagées, actions du créateur. */
@Component({
  selector: 'app-group-detail-page',
  imports: [
    EmptyStateComponent,
    MatButtonModule,
    MatCardModule,
    MatIconModule,
    MatPaginatorModule,
    MatProgressSpinnerModule,
    MemberPickerComponent,
    RouterLink,
    SheetCardComponent,
  ],
  providers: [GroupsStore],
  templateUrl: './group-detail.page.html',
  styleUrl: './group-detail.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GroupDetailPage {
  protected readonly store = inject(GroupsStore);
  private readonly authStore = inject(AuthStore);
  private readonly dialog = inject(MatDialog);
  private readonly router = inject(Router);
  private readonly notifications = inject(NotificationService);

  /** Paramètre de la route, fourni par withComponentInputBinding. */
  readonly groupId = input.required<string>();

  protected readonly pageSize = GROUP_SHEETS_PAGE_SIZE;
  protected readonly busy = signal(false);
  protected readonly describe = describeStudies;
  protected readonly myId = computed(() => this.authStore.user()?.id ?? null);
  protected readonly isOwner = computed(() => this.store.group()?.owner.id === this.myId());

  constructor() {
    effect(() => {
      const groupId = this.groupId();
      untracked(() => this.store.loadGroup(groupId));
    });
  }

  protected changePage(event: PageEvent): void {
    this.store.loadSheets(this.groupId(), event.pageIndex + 1);
  }

  protected addMember(userId: string): void {
    this.run(this.store.addMember(this.groupId(), userId), 'Membre ajouté.');
  }

  protected removeMember(member: PublicUser): void {
    this.confirm(
      `Retirer ${member.username} du groupe ?`,
      'Ses accès aux fiches partagées avec le groupe seront retirés.',
      'Retirer',
      () =>
        this.run(
          this.store.removeMember(this.groupId(), member.id),
          `${member.username} a été retiré du groupe.`,
        ),
    );
  }

  protected leave(): void {
    const myId = this.myId();
    if (!myId) return;
    this.confirm(
      'Quitter le groupe ?',
      'Vous ne verrez plus les fiches partagées avec le groupe, et vos partages vers lui seront arrêtés.',
      'Quitter',
      () =>
        this.store.removeMember(this.groupId(), myId).subscribe({
          next: () => {
            this.notifications.success('Vous avez quitté le groupe.');
            void this.router.navigateByUrl('/groups');
          },
          error: (error: unknown) => this.fail(error),
        }),
    );
  }

  protected edit(): void {
    const group = this.store.group();
    if (!group) return;
    openGroupFormDialog(this.dialog, {
      title: 'Modifier le groupe',
      submitLabel: 'Enregistrer',
      initial: { name: group.name, description: group.description },
    })
      .pipe(filter((changes): changes is CreateGroupRequest => changes !== undefined))
      .subscribe((changes) => this.run(this.store.update(group.id, changes), 'Groupe enregistré.'));
  }

  protected delete(): void {
    const group = this.store.group();
    if (!group) return;
    openConfirmDialog(this.dialog, {
      title: `Supprimer « ${group.name} » ?`,
      message: 'Les fiches partagées avec ce groupe ne seront plus visibles par ses membres.',
      confirmLabel: 'Supprimer',
    })
      .pipe(
        filter(Boolean),
        switchMap(() => this.store.delete(group.id)),
      )
      .subscribe({
        next: () => {
          this.notifications.success('Groupe supprimé.');
          void this.router.navigateByUrl('/groups');
        },
        error: (error: unknown) => this.fail(error),
      });
  }

  private confirm(title: string, message: string, confirmLabel: string, action: () => void): void {
    openConfirmDialog(this.dialog, { title, message, confirmLabel })
      .pipe(filter(Boolean))
      .subscribe(() => action());
  }

  private run(action: Observable<unknown>, successMessage: string): void {
    this.busy.set(true);
    action.subscribe({
      next: () => {
        this.busy.set(false);
        this.notifications.success(successMessage);
      },
      error: (error: unknown) => this.fail(error),
    });
  }

  private fail(error: unknown): void {
    this.busy.set(false);
    this.notifications.error(getApiErrorMessage(error, 'L’action a échoué. Réessayez.'));
  }
}
