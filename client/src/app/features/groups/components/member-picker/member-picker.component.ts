import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';

import type { PublicUser } from '@studyshare/shared';

/** Choix d'un ami à ajouter au groupe, parmi ceux qui n'en font pas encore partie. */
@Component({
  selector: 'app-member-picker',
  imports: [MatButtonModule, MatFormFieldModule, MatIconModule, MatSelectModule],
  template: `
    @if (candidates().length === 0) {
      <p class="hint">Tous vos amis font déjà partie du groupe.</p>
    } @else {
      <mat-form-field appearance="outline" subscriptSizing="dynamic" class="field">
        <mat-label>Ajouter un ami</mat-label>
        <mat-select [value]="selected()" (selectionChange)="selected.set($event.value)">
          @for (friend of candidates(); track friend.id) {
            <mat-option [value]="friend.id">{{ friend.username }}</mat-option>
          }
        </mat-select>
      </mat-form-field>
      <button mat-flat-button type="button" [disabled]="!selected() || busy()" (click)="submit()">
        <mat-icon aria-hidden="true">person_add</mat-icon>
        Ajouter
      </button>
    }
  `,
  styles: `
    :host {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 12px;
    }
    .field {
      flex: 1 1 220px;
      max-width: 320px;
    }
    .hint {
      margin: 0;
      color: var(--mat-sys-on-surface-variant);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MemberPickerComponent {
  readonly friends = input.required<PublicUser[]>();
  readonly members = input.required<PublicUser[]>();
  readonly busy = input(false);
  readonly add = output<string>();

  protected readonly selected = signal<string | null>(null);

  protected readonly candidates = computed(() => {
    const memberIds = new Set(this.members().map((member) => member.id));
    return this.friends().filter((friend) => !memberIds.has(friend.id));
  });

  protected submit(): void {
    const userId = this.selected();
    if (!userId) return;
    this.add.emit(userId);
    this.selected.set(null);
  }
}
