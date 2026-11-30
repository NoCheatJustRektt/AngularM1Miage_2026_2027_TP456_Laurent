import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

import type { UserRelation } from '@studyshare/shared';

/**
 * Action d'amitié selon mon lien avec un utilisateur : « Inviter », « Accepter l'invitation »
 * (une invitation en retour l'accepte), « Invitation envoyée » ou « Ami ». Rien pour moi-même.
 * Le composant émet seulement la demande : la page fait l'appel.
 */
@Component({
  selector: 'app-relation-button',
  imports: [MatButtonModule, MatIconModule],
  template: `
    @switch (relation()) {
      @case ('none') {
        <button mat-stroked-button type="button" [disabled]="busy()" (click)="invite.emit()">
          <mat-icon aria-hidden="true">person_add</mat-icon>
          Inviter
        </button>
      }
      @case ('request_received') {
        <button mat-flat-button type="button" [disabled]="busy()" (click)="invite.emit()">
          <mat-icon aria-hidden="true">how_to_reg</mat-icon>
          Accepter l'invitation
        </button>
      }
      @case ('request_sent') {
        <span class="status">
          <mat-icon aria-hidden="true">schedule</mat-icon>
          Invitation envoyée
        </span>
      }
      @case ('friend') {
        <span class="status friend">
          <mat-icon aria-hidden="true">people</mat-icon>
          Ami
        </span>
      }
    }
  `,
  styles: `
    .status {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      color: var(--mat-sys-on-surface-variant);
      font: var(--mat-sys-label-large);
    }
    .friend {
      color: var(--mat-sys-primary);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RelationButtonComponent {
  readonly relation = input.required<UserRelation>();
  /** Désactive le bouton pendant l'envoi. */
  readonly busy = input(false);
  readonly invite = output();
}
