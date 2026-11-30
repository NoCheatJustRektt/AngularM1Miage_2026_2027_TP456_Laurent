import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  untracked,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatChipsModule } from '@angular/material/chips';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Router, RouterLink } from '@angular/router';
import { filter, switchMap } from 'rxjs';

import type { CreateReportRequest, SheetStatus } from '@studyshare/shared';

import { AuthStore } from '../../../../core/auth/auth.store';
import { NotificationService } from '../../../../core/notifications/notification.service';
import { FileSizePipe } from '../../../../shared/pipes/file-size.pipe';
import { LevelLabelPipe, SubjectLabelPipe } from '../../../../shared/pipes/label.pipes';
import { openConfirmDialog } from '../../../../shared/ui/confirm-dialog/confirm-dialog.component';
import { StatusBadgeComponent } from '../../../../shared/ui/status-badge/status-badge.component';
import { VisibilityIconComponent } from '../../../../shared/ui/visibility-icon/visibility-icon.component';
import { getApiErrorMessage } from '../../../../shared/utils/api-errors';
import { openReportDialog } from '../../components/report-dialog/report-dialog.component';
import { openShareDialog } from '../../components/share-dialog/share-dialog.component';
import { StatusActionsComponent } from '../../components/status-actions/status-actions.component';
import { SheetsStore, STATUS_CHANGE_MESSAGES } from '../../data/sheets.store';

/** Détail d'une fiche (/sheets/:sheetId) : informations, fichiers, actions du propriétaire. */
@Component({
  selector: 'app-sheet-detail-page',
  imports: [
    DatePipe,
    FileSizePipe,
    LevelLabelPipe,
    MatButtonModule,
    MatCardModule,
    MatChipsModule,
    MatIconModule,
    MatProgressSpinnerModule,
    RouterLink,
    StatusActionsComponent,
    StatusBadgeComponent,
    SubjectLabelPipe,
    VisibilityIconComponent,
  ],
  templateUrl: './sheet-detail.page.html',
  styleUrl: './sheet-detail.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SheetDetailPage {
  protected readonly store = inject(SheetsStore);
  private readonly authStore = inject(AuthStore);
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);
  private readonly notifications = inject(NotificationService);

  readonly sheetId = input.required<string>();

  protected readonly sheet = computed(() => {
    const sheet = this.store.currentSheet();
    return sheet?.id === this.sheetId() ? sheet : null;
  });
  protected readonly isOwner = computed(() => this.sheet()?.owner.id === this.authStore.user()?.id);

  constructor() {
    effect(() => {
      const sheetId = this.sheetId();
      untracked(() => this.store.loadSheet(sheetId));
    });
  }

  /** Signale la fiche d'un autre ; au 3e signalement, elle part en modération et disparaît. */
  protected report(): void {
    const sheet = this.sheet();
    if (!sheet) return;
    openReportDialog(this.dialog, { title: sheet.title })
      .pipe(
        filter((request): request is CreateReportRequest => request !== undefined),
        switchMap((request) => this.store.report(sheet.id, request)),
      )
      .subscribe({
        next: (response) => {
          if (response.sheetStatus === 'reported') {
            this.notifications.success(
              'Merci. La fiche est maintenant examinée par un modérateur.',
            );
            void this.router.navigateByUrl('/');
          } else {
            this.notifications.success('Merci, votre signalement a été envoyé.');
          }
        },
        error: (error: unknown) =>
          this.notifications.error(
            getApiErrorMessage(error, "Le signalement n'a pas pu être envoyé."),
          ),
      });
  }

  protected openSharing(): void {
    const sheet = this.sheet();
    if (!sheet) return;
    openShareDialog(this.dialog, {
      sheetId: sheet.id,
      title: sheet.title,
      visibility: sheet.visibility,
    });
  }

  protected download(fileId: string): void {
    this.store.download(this.sheetId(), fileId).subscribe({
      error: (error: unknown) =>
        this.notifications.error(getApiErrorMessage(error, 'Le téléchargement a échoué.')),
    });
  }

  protected changeStatus(status: SheetStatus): void {
    this.store.changeStatus(this.sheetId(), status).subscribe({
      next: () => this.notifications.success(STATUS_CHANGE_MESSAGES[status]),
      error: (error: unknown) =>
        this.notifications.error(getApiErrorMessage(error, "L'état n'a pas pu être changé.")),
    });
  }

  protected delete(): void {
    const sheet = this.sheet();
    if (!sheet) return;
    openConfirmDialog(this.dialog, {
      title: 'Supprimer la fiche ?',
      message: `« ${sheet.title} » et ses fichiers seront supprimés définitivement.`,
      confirmLabel: 'Supprimer',
    })
      .pipe(
        filter(Boolean),
        switchMap(() => this.store.delete(sheet.id)),
      )
      .subscribe({
        next: () => {
          this.notifications.success('Fiche supprimée.');
          void this.router.navigateByUrl('/my-sheets');
        },
        error: (error: unknown) =>
          this.notifications.error(
            getApiErrorMessage(error, "La fiche n'a pas pu être supprimée."),
          ),
      });
  }
}
