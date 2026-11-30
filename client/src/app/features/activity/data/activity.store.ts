import { computed, inject, Injectable, signal } from '@angular/core';

import type { Activity } from '@studyshare/shared';

import { ActivityApi } from './activity.api';

export const ACTIVITY_PAGE_SIZE = 10;

/** Fil d'activité affiché : les pages déjà chargées, mises bout à bout. Fourni par le composant. */
@Injectable()
export class ActivityStore {
  private readonly api = inject(ActivityApi);

  readonly activities = signal<Activity[]>([]);
  readonly total = signal(0);
  readonly isLoading = signal(false);
  readonly error = signal<string | null>(null);
  private readonly page = signal(0);

  readonly hasMore = computed(() => this.activities().length < this.total());

  /** Charge la première page (et efface ce qui était affiché). */
  load(): void {
    this.activities.set([]);
    this.page.set(0);
    this.loadMore();
  }

  /** Ajoute la page suivante à la suite du fil. */
  loadMore(): void {
    const next = this.page() + 1;
    this.isLoading.set(true);
    this.api.getFeed(next, ACTIVITY_PAGE_SIZE).subscribe({
      next: (page) => {
        this.activities.update((activities) => [...activities, ...page.items]);
        this.total.set(page.total);
        this.page.set(next);
        this.isLoading.set(false);
        this.error.set(null);
      },
      error: () => {
        this.isLoading.set(false);
        this.error.set("L'activité de vos amis n'a pas pu être chargée.");
      },
    });
  }
}
