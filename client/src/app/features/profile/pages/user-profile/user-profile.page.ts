import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatPaginatorModule, type PageEvent } from '@angular/material/paginator';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { RouterLink } from '@angular/router';
import { catchError, map, of, startWith, switchMap } from 'rxjs';

import type { Paginated, SheetSummary, UserProfile } from '@studyshare/shared';

import { NotificationService } from '../../../../core/notifications/notification.service';
import { EmptyStateComponent } from '../../../../shared/ui/empty-state/empty-state.component';
import { RelationButtonComponent } from '../../../../shared/ui/relation-button/relation-button.component';
import { SheetCardComponent } from '../../../../shared/ui/sheet-card/sheet-card.component';
import { getApiErrorMessage } from '../../../../shared/utils/api-errors';
import { describeStudies } from '../../../../shared/utils/labels';
import { UsersApi } from '../../data/users.api';

export const USER_SHEETS_PAGE_SIZE = 12;

type ProfileState =
  | { state: 'loading' }
  | { state: 'loaded'; profile: UserProfile }
  | { state: 'not-found' }
  | { state: 'error' };

/** Profil d'un utilisateur (/users/:userId) : ses informations, notre lien et ses fiches. */
@Component({
  selector: 'app-user-profile-page',
  imports: [
    EmptyStateComponent,
    MatButtonModule,
    MatCardModule,
    MatIconModule,
    MatPaginatorModule,
    MatProgressSpinnerModule,
    RelationButtonComponent,
    RouterLink,
    SheetCardComponent,
  ],
  templateUrl: './user-profile.page.html',
  styleUrl: './user-profile.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UserProfilePage {
  private readonly api = inject(UsersApi);
  private readonly notifications = inject(NotificationService);

  /** Paramètre de la route, fourni par withComponentInputBinding. */
  readonly userId = input.required<string>();

  protected readonly pageSize = USER_SHEETS_PAGE_SIZE;
  protected readonly page = signal(1);
  protected readonly profileState = signal<ProfileState>({ state: 'loading' });
  protected readonly sheets = signal<Paginated<SheetSummary> | null>(null);
  protected readonly isInviting = signal(false);

  protected readonly profile = computed(() => {
    const current = this.profileState();
    return current.state === 'loaded' ? current.profile : null;
  });
  protected readonly studies = computed(() => {
    const profile = this.profile();
    return profile ? describeStudies(profile) : '';
  });

  constructor() {
    toObservable(this.userId)
      .pipe(
        switchMap((userId) => {
          // Nouveau profil : on repart de la première page de ses fiches.
          this.page.set(1);
          return this.api.getProfile(userId).pipe(
            map((profile): ProfileState => ({ state: 'loaded', profile })),
            catchError((error: unknown) =>
              of<ProfileState>(
                error instanceof HttpErrorResponse && [400, 404].includes(error.status)
                  ? { state: 'not-found' }
                  : { state: 'error' },
              ),
            ),
            startWith<ProfileState>({ state: 'loading' }),
          );
        }),
        takeUntilDestroyed(),
      )
      .subscribe((state) => this.profileState.set(state));

    toObservable(computed(() => ({ userId: this.userId(), page: this.page() })))
      .pipe(
        switchMap(({ userId, page }) =>
          this.api
            .getUserSheets(userId, page, USER_SHEETS_PAGE_SIZE)
            .pipe(catchError(() => of(null))),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((sheets) => this.sheets.set(sheets));
  }

  protected changePage(event: PageEvent): void {
    this.page.set(event.pageIndex + 1);
  }

  protected invite(): void {
    const profile = this.profile();
    if (!profile) return;
    this.isInviting.set(true);
    this.api.sendFriendRequest(profile.id).subscribe({
      next: (response) => {
        this.isInviting.set(false);
        const accepted = response.status === 'accepted';
        this.profileState.set({
          state: 'loaded',
          profile: { ...profile, relation: accepted ? 'friend' : 'request_sent' },
        });
        this.notifications.success(
          accepted
            ? `Vous êtes maintenant ami avec ${profile.username}.`
            : `Invitation envoyée à ${profile.username}.`,
        );
      },
      error: (error: unknown) => {
        this.isInviting.set(false);
        this.notifications.error(
          getApiErrorMessage(error, 'L’invitation n’a pas pu être envoyée.'),
        );
      },
    });
  }
}
