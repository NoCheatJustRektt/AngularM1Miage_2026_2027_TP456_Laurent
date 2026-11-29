import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { catchError, combineLatest, map, of, startWith, timer } from 'rxjs';

import { HealthApi } from '../../health/health.api';

/** Délai au-delà duquel on considère que le serveur (offre gratuite Render) se réveille. */
export const SLOW_SERVER_DELAY_MS = 2000;

/**
 * Bandeau « Réveil du serveur… » : au chargement, l'application interroge l'API ;
 * si elle met plus de 2 secondes à répondre, on prévient l'utilisateur.
 */
@Component({
  selector: 'app-server-wakeup',
  imports: [MatProgressBarModule],
  templateUrl: './server-wakeup.component.html',
  styleUrl: './server-wakeup.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ServerWakeupComponent {
  private readonly hasResponded$ = inject(HealthApi)
    .getHealth()
    .pipe(
      map(() => true),
      catchError(() => of(true)),
      startWith(false),
    );

  private readonly isDelayElapsed$ = timer(SLOW_SERVER_DELAY_MS).pipe(
    map(() => true),
    startWith(false),
  );

  protected readonly isWakingUp = toSignal(
    combineLatest([this.isDelayElapsed$, this.hasResponded$]).pipe(
      map(([isDelayElapsed, hasResponded]) => isDelayElapsed && !hasResponded),
    ),
    { initialValue: false },
  );
}
