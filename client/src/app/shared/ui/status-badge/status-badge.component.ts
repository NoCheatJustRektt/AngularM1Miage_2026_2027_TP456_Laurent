import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import type { SheetStatus } from '@studyshare/shared';

import { StatusLabelPipe } from '../../pipes/label.pipes';

/** Pastille de couleur indiquant l'état d'une fiche. */
@Component({
  selector: 'app-status-badge',
  imports: [StatusLabelPipe],
  template: '<span class="badge" [attr.data-status]="status()">{{ status() | statusLabel }}</span>',
  styleUrl: './status-badge.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StatusBadgeComponent {
  readonly status = input.required<SheetStatus>();
}
