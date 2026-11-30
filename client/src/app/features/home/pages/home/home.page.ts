import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { RouterLink } from '@angular/router';
import { catchError, map, type Observable, of, startWith, Subject, switchMap } from 'rxjs';

import type { SheetSummary } from '@studyshare/shared';

import { AuthStore } from '../../../../core/auth/auth.store';
import { HealthApi } from '../../../../core/health/health.api';
import { EmptyStateComponent } from '../../../../shared/ui/empty-state/empty-state.component';
import { SheetCardComponent } from '../../../../shared/ui/sheet-card/sheet-card.component';
import { HomeApi } from '../../data/home.api';

type ApiStatus = 'checking' | 'online' | 'offline';

type RecentSheets =
  { state: 'loading' } | { state: 'loaded'; sheets: SheetSummary[] } | { state: 'error' };

/**
 * Page d'accueil : les fiches récemment ajoutées (« Partagées avec moi » à l'étape 5,
 * activité des amis à l'étape 6) et l'état du serveur.
 */
@Component({
  selector: 'app-home-page',
  imports: [
    EmptyStateComponent,
    MatButtonModule,
    MatCardModule,
    MatIconModule,
    MatProgressSpinnerModule,
    RouterLink,
    SheetCardComponent,
  ],
  templateUrl: './home.page.html',
  styleUrl: './home.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomePage {
  private readonly healthApi = inject(HealthApi);
  private readonly retry$ = new Subject<void>();

  private readonly authStore = inject(AuthStore);

  protected readonly username = computed(() => this.authStore.user()?.username ?? '');

  protected readonly recent = toSignal(
    inject(HomeApi)
      .getRecentSheets()
      .pipe(
        map((sheets): RecentSheets => ({ state: 'loaded', sheets })),
        catchError(() => of<RecentSheets>({ state: 'error' })),
      ),
    { initialValue: { state: 'loading' } as RecentSheets },
  );

  protected readonly apiStatus = toSignal(
    this.retry$.pipe(
      startWith(undefined),
      switchMap(() => this.checkApi()),
    ),
    { initialValue: 'checking' as ApiStatus },
  );

  protected readonly recentSheets = computed(() => {
    const recent = this.recent();
    return recent.state === 'loaded' ? recent.sheets : [];
  });

  protected retry(): void {
    this.retry$.next();
  }

  private checkApi(): Observable<ApiStatus> {
    return this.healthApi.getHealth().pipe(
      map((): ApiStatus => 'online'),
      catchError(() => of<ApiStatus>('offline')),
      startWith<ApiStatus>('checking'),
    );
  }
}
