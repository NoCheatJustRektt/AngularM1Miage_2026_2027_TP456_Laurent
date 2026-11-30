import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatPaginatorModule, type PageEvent } from '@angular/material/paginator';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { filter, of, switchMap } from 'rxjs';

import type { ModerationDecision, ModerationSheet } from '@studyshare/shared';

import { NotificationService } from '../../../../core/notifications/notification.service';
import { openConfirmDialog } from '../../../../shared/ui/confirm-dialog/confirm-dialog.component';
import { EmptyStateComponent } from '../../../../shared/ui/empty-state/empty-state.component';
import { SheetCardComponent } from '../../../../shared/ui/sheet-card/sheet-card.component';
import { getApiErrorMessage } from '../../../../shared/utils/api-errors';
import { REPORT_REASON_LABELS } from '../../../../shared/utils/labels';
import { MODERATION_PAGE_SIZE, ModerationStore } from '../../data/moderation.store';

/** File de modération (/moderation, modérateurs) : fiches signalées, motifs, décisions. */
@Component({
  selector: 'app-moderation-queue-page',
  imports: [
    DatePipe,
    EmptyStateComponent,
    MatButtonModule,
    MatIconModule,
    MatPaginatorModule,
    MatProgressSpinnerModule,
    SheetCardComponent,
  ],
  providers: [ModerationStore],
  templateUrl: './moderation-queue.page.html',
  styleUrl: './moderation-queue.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ModerationQueuePage {
  protected readonly store = inject(ModerationStore);
  private readonly dialog = inject(MatDialog);
  private readonly notifications = inject(NotificationService);

  protected readonly pageSize = MODERATION_PAGE_SIZE;
  protected readonly reasonLabels = REPORT_REASON_LABELS;
  /** Fiche dont la décision est en cours d'envoi. */
  protected readonly busyId = signal<string | null>(null);

  constructor() {
    this.store.load();
  }

  protected changePage(event: PageEvent): void {
    this.store.load(event.pageIndex + 1);
  }

  /** Republier ne demande pas de confirmation ; archiver, si : le propriétaire ne pourra pas revenir en arrière. */
  protected decide(sheet: ModerationSheet, decision: ModerationDecision): void {
    const confirmation =
      decision === 'archive'
        ? openConfirmDialog(this.dialog, {
            title: `Archiver « ${sheet.title} » ?`,
            message: 'La fiche sera retirée, et son auteur ne pourra plus la republier.',
            confirmLabel: 'Archiver',
          })
        : of(true);
    confirmation
      .pipe(
        filter(Boolean),
        switchMap(() => {
          this.busyId.set(sheet.id);
          return this.store.decide(sheet.id, decision);
        }),
      )
      .subscribe({
        next: () => {
          this.busyId.set(null);
          this.notifications.success(
            decision === 'restore' ? 'Fiche republiée.' : 'Fiche archivée.',
          );
        },
        error: (error: unknown) => {
          this.busyId.set(null);
          this.notifications.error(
            getApiErrorMessage(error, "La décision n'a pas pu être enregistrée."),
          );
        },
      });
  }
}
