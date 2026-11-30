import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { RouterLink } from '@angular/router';
import { debounceTime, distinctUntilChanged } from 'rxjs';

import {
  USER_SEARCH_MIN_LENGTH,
  USERNAME_MAX_LENGTH,
  type UserSearchResult,
} from '@studyshare/shared';

import { RelationButtonComponent } from '../../../../shared/ui/relation-button/relation-button.component';
import { describeStudies } from '../../../../shared/utils/labels';

/** Attente après la dernière frappe avant de lancer la recherche, en millisecondes. */
export const USER_SEARCH_DEBOUNCE_MS = 300;

/** Recherche d'utilisateurs par nom, avec le bouton d'invitation de chaque résultat. */
@Component({
  selector: 'app-user-search',
  imports: [
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressBarModule,
    ReactiveFormsModule,
    RelationButtonComponent,
    RouterLink,
  ],
  templateUrl: './user-search.component.html',
  styleUrl: './user-search.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UserSearchComponent {
  /** `null` tant qu'aucune recherche n'a été faite. */
  readonly results = input<UserSearchResult[] | null>(null);
  readonly isSearching = input(false);
  /** Identifiant de l'utilisateur dont l'invitation est en cours d'envoi. */
  readonly busyUserId = input<string | null>(null);

  readonly queryChange = output<string>();
  readonly invite = output<UserSearchResult>();

  protected readonly minLength = USER_SEARCH_MIN_LENGTH;
  protected readonly maxLength = USERNAME_MAX_LENGTH;
  protected readonly queryControl = new FormControl('', { nonNullable: true });

  constructor() {
    this.queryControl.valueChanges
      .pipe(debounceTime(USER_SEARCH_DEBOUNCE_MS), distinctUntilChanged(), takeUntilDestroyed())
      .subscribe((query) => this.queryChange.emit(query));
  }

  protected readonly describe = describeStudies;
}
