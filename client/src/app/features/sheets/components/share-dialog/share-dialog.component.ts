import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { filter, switchMap } from 'rxjs';

import type { Share, SheetVisibility } from '@studyshare/shared';

import { NotificationService } from '../../../../core/notifications/notification.service';
import { openConfirmDialog } from '../../../../shared/ui/confirm-dialog/confirm-dialog.component';
import { getApiErrorMessage } from '../../../../shared/utils/api-errors';
import { type ShareCandidate, SharesStore } from '../../data/shares.store';

export interface ShareDialogData {
  sheetId: string;
  title: string;
  visibility: SheetVisibility;
}

/**
 * Fenêtre de partage d'une fiche : qui y a accès (avec ✕ pour arrêter) et ajout d'un ami
 * ou d'un groupe dont je suis membre.
 */
@Component({
  selector: 'app-share-dialog',
  imports: [
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatIconModule,
    MatProgressSpinnerModule,
    MatSelectModule,
  ],
  providers: [SharesStore],
  templateUrl: './share-dialog.component.html',
  styleUrl: './share-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShareDialogComponent {
  protected readonly data = inject<ShareDialogData>(MAT_DIALOG_DATA);
  protected readonly store = inject(SharesStore);
  private readonly dialog = inject(MatDialog);
  private readonly notifications = inject(NotificationService);

  protected readonly selected = signal<ShareCandidate | null>(null);
  protected readonly busy = signal(false);
  protected readonly friendCandidates = computed(() =>
    this.store.candidates().filter((candidate) => candidate.targetType === 'user'),
  );
  protected readonly groupCandidates = computed(() =>
    this.store.candidates().filter((candidate) => candidate.targetType === 'group'),
  );

  constructor() {
    this.store.load(this.data.sheetId);
  }

  protected labelOf(share: Share): string {
    return share.targetType === 'user' ? share.target.username : share.target.name;
  }

  protected share(): void {
    const candidate = this.selected();
    if (!candidate) return;
    this.busy.set(true);
    this.store.share(this.data.sheetId, candidate).subscribe({
      next: () => {
        this.busy.set(false);
        this.selected.set(null);
        this.notifications.success(`Fiche partagée avec ${candidate.label}.`);
      },
      error: (error: unknown) => this.fail(error),
    });
  }

  protected revoke(share: Share): void {
    const label = this.labelOf(share);
    openConfirmDialog(this.dialog, {
      title: `Arrêter le partage avec ${label} ?`,
      message: 'L’accès à la fiche est retiré immédiatement.',
      confirmLabel: 'Arrêter le partage',
    })
      .pipe(
        filter(Boolean),
        switchMap(() => {
          this.busy.set(true);
          return this.store.revoke(this.data.sheetId, share);
        }),
      )
      .subscribe({
        next: () => {
          this.busy.set(false);
          this.notifications.success(`Partage avec ${label} arrêté.`);
        },
        error: (error: unknown) => this.fail(error),
      });
  }

  private fail(error: unknown): void {
    this.busy.set(false);
    this.notifications.error(getApiErrorMessage(error, 'L’action a échoué. Réessayez.'));
  }
}

/** Ouvre la fenêtre de partage d'une fiche. */
export function openShareDialog(dialog: MatDialog, data: ShareDialogData): void {
  dialog.open(ShareDialogComponent, { data, width: '520px', autoFocus: false });
}
