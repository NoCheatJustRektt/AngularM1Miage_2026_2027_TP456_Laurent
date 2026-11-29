import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatPaginatorModule, type PageEvent } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTabsModule } from '@angular/material/tabs';
import { RouterLink } from '@angular/router';
import { filter, switchMap } from 'rxjs';

import type { SheetStatus, SheetSummary } from '@studyshare/shared';

import { NotificationService } from '../../../../core/notifications/notification.service';
import { FileSizePipe } from '../../../../shared/pipes/file-size.pipe';
import { openConfirmDialog } from '../../../../shared/ui/confirm-dialog/confirm-dialog.component';
import { EmptyStateComponent } from '../../../../shared/ui/empty-state/empty-state.component';
import { SheetCardComponent } from '../../../../shared/ui/sheet-card/sheet-card.component';
import { getApiErrorMessage } from '../../../../shared/utils/api-errors';
import { StatusActionsComponent } from '../../components/status-actions/status-actions.component';
import {
  MY_SHEETS_PAGE_SIZE,
  type MySheetsTab,
  SheetsStore,
  STATUS_CHANGE_MESSAGES,
} from '../../data/sheets.store';

interface TabDefinition {
  key: MySheetsTab;
  label: string;
  emptyMessage: string;
}

const TABS = [
  { key: 'drafts', label: 'Brouillons', emptyMessage: "Vous n'avez aucun brouillon." },
  { key: 'published', label: 'Publiées', emptyMessage: "Vous n'avez encore publié aucune fiche." },
  { key: 'archived', label: 'Archivées', emptyMessage: "Vous n'avez aucune fiche archivée." },
] as const satisfies readonly TabDefinition[];

/** Page « Mes fiches » : mes fiches par état, l'espace utilisé et les actions sur chaque fiche. */
@Component({
  selector: 'app-my-sheets-page',
  imports: [
    EmptyStateComponent,
    FileSizePipe,
    MatButtonModule,
    MatIconModule,
    MatPaginatorModule,
    MatProgressBarModule,
    MatProgressSpinnerModule,
    MatTabsModule,
    RouterLink,
    SheetCardComponent,
    StatusActionsComponent,
  ],
  templateUrl: './my-sheets.page.html',
  styleUrl: './my-sheets.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MySheetsPage {
  protected readonly store = inject(SheetsStore);
  private readonly dialog = inject(MatDialog);
  private readonly notifications = inject(NotificationService);

  protected readonly tabs = TABS;
  protected readonly pageSize = MY_SHEETS_PAGE_SIZE;
  protected readonly selectedTabIndex = computed(() =>
    TABS.findIndex((tab) => tab.key === this.store.tab()),
  );
  protected readonly currentTab = computed(() => TABS[this.selectedTabIndex()] ?? TABS[0]);
  protected readonly quotaPercent = computed(() => {
    const quota = this.store.quota();
    return quota ? Math.min(100, Math.round((100 * quota.used) / quota.limit)) : 0;
  });

  constructor() {
    this.store.loadMySheets(this.store.tab());
    this.store.loadQuota();
  }

  /** Nombre de fiches affiché à côté du titre de l'onglet. */
  protected countFor(tab: MySheetsTab): number {
    const counts = this.store.myCounts();
    if (!counts) return 0;
    if (tab === 'drafts') return counts.draft;
    if (tab === 'archived') return counts.archived;
    return counts.published + counts.reported;
  }

  protected selectTab(index: number): void {
    const tab = TABS[index];
    if (tab) this.store.loadMySheets(tab.key);
  }

  protected changePage(event: PageEvent): void {
    this.store.loadMySheets(this.store.tab(), event.pageIndex + 1);
  }

  protected changeStatus(sheet: SheetSummary, status: SheetStatus): void {
    this.store.changeStatus(sheet.id, status).subscribe({
      next: () => this.notifications.success(STATUS_CHANGE_MESSAGES[status]),
      error: (error: unknown) =>
        this.notifications.error(getApiErrorMessage(error, "L'état n'a pas pu être changé.")),
    });
  }

  protected delete(sheet: SheetSummary): void {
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
        next: () => this.notifications.success('Fiche supprimée.'),
        error: (error: unknown) =>
          this.notifications.error(
            getApiErrorMessage(error, "La fiche n'a pas pu être supprimée."),
          ),
      });
  }
}
