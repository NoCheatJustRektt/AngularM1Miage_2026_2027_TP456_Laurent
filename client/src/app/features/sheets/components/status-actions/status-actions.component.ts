import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';

import type { Sheet, SheetStatus } from '@studyshare/shared';

/**
 * Boutons d'action du propriétaire, selon l'état de la fiche
 * (transitions de docs/MODELE_DONNEES.md, « Cycle de vie d'une fiche »).
 */
@Component({
  selector: 'app-status-actions',
  imports: [MatButtonModule, MatIconModule, RouterLink],
  templateUrl: './status-actions.component.html',
  styles: ':host { display: contents; } .note { color: var(--mat-sys-on-surface-variant); }',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StatusActionsComponent {
  readonly sheet = input.required<Pick<Sheet, 'id' | 'status' | 'archivedByModerator'>>();
  readonly disabled = input(false);

  readonly statusChange = output<SheetStatus>();
  readonly deleteRequest = output<void>();
}
