import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';

import type { SheetVisibility } from '@studyshare/shared';

import { VISIBILITY_LABELS } from '../../utils/labels';

/** Cadenas pour une fiche privée, globe pour une fiche publique. */
@Component({
  selector: 'app-visibility-icon',
  imports: [MatIconModule, MatTooltipModule],
  template: `
    <mat-icon class="icon" [matTooltip]="label()" [attr.aria-label]="label()" role="img">
      {{ visibility() === 'private' ? 'lock' : 'public' }}
    </mat-icon>
  `,
  styles: '.icon { font-size: 20px; width: 20px; height: 20px; vertical-align: middle; }',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VisibilityIconComponent {
  readonly visibility = input.required<SheetVisibility>();

  protected readonly label = computed(
    () => `Fiche ${VISIBILITY_LABELS[this.visibility()].toLowerCase()}`,
  );
}
