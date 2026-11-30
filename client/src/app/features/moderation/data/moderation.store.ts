import { inject, Injectable, signal } from '@angular/core';
import { type Observable, tap } from 'rxjs';

import type { ModerationDecision, ModerationSheet, Sheet } from '@studyshare/shared';

import { ModerationApi } from './moderation.api';

export const MODERATION_PAGE_SIZE = 20;

/** File de modération affichée. Fourni par la page. */
@Injectable()
export class ModerationStore {
  private readonly api = inject(ModerationApi);

  readonly sheets = signal<ModerationSheet[]>([]);
  readonly total = signal(0);
  readonly page = signal(1);
  readonly isLoading = signal(false);
  readonly error = signal<string | null>(null);

  load(page = 1): void {
    this.isLoading.set(true);
    this.api.listQueue(page, MODERATION_PAGE_SIZE).subscribe({
      next: (result) => {
        this.sheets.set(result.items);
        this.total.set(result.total);
        this.page.set(page);
        this.isLoading.set(false);
        this.error.set(null);
      },
      error: () => {
        this.isLoading.set(false);
        this.error.set("La file de modération n'a pas pu être chargée. Réessayez.");
      },
    });
  }

  /** Applique une décision ; la fiche traitée quitte la file. */
  decide(sheetId: string, decision: ModerationDecision): Observable<Sheet> {
    return this.api.decide(sheetId, decision).pipe(
      tap(() => {
        this.sheets.update((sheets) => sheets.filter((sheet) => sheet.id !== sheetId));
        this.total.update((total) => Math.max(0, total - 1));
      }),
    );
  }
}
