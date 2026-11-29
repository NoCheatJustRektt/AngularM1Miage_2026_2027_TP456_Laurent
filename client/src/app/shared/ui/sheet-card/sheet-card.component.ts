import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { MatChipsModule } from '@angular/material/chips';
import { RouterLink } from '@angular/router';

import type { SheetSummary } from '@studyshare/shared';

import { LevelLabelPipe, SubjectLabelPipe } from '../../pipes/label.pipes';
import { StatusBadgeComponent } from '../status-badge/status-badge.component';
import { VisibilityIconComponent } from '../visibility-icon/visibility-icon.component';

/** Carte d'une fiche dans une liste. Les boutons d'action sont projetés dans la carte. */
@Component({
  selector: 'app-sheet-card',
  imports: [
    DatePipe,
    LevelLabelPipe,
    MatCardModule,
    MatChipsModule,
    RouterLink,
    StatusBadgeComponent,
    SubjectLabelPipe,
    VisibilityIconComponent,
  ],
  templateUrl: './sheet-card.component.html',
  styleUrl: './sheet-card.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SheetCardComponent {
  readonly sheet = input.required<SheetSummary>();
  /** Afficher la pastille d'état (utile dans « Mes fiches »). */
  readonly showStatus = input(false);
}
