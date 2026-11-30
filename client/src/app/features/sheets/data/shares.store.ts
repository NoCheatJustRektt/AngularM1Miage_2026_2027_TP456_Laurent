import { computed, inject, Injectable, signal } from '@angular/core';
import { forkJoin, type Observable, tap } from 'rxjs';

import type { Group, PublicUser, Share, ShareTargetType } from '@studyshare/shared';

import { SharesApi } from './shares.api';

/** Un destinataire possible d'un partage, ami ou groupe. */
export interface ShareCandidate {
  targetType: ShareTargetType;
  id: string;
  label: string;
}

/** État de la fenêtre de partage d'une fiche. Fourni par la fenêtre (une instance par ouverture). */
@Injectable()
export class SharesStore {
  private readonly api = inject(SharesApi);

  readonly shares = signal<Share[]>([]);
  readonly friends = signal<PublicUser[]>([]);
  readonly groups = signal<Group[]>([]);
  readonly isLoading = signal(false);
  readonly error = signal<string | null>(null);

  /** Amis et groupes qui n'ont pas encore accès à la fiche. */
  readonly candidates = computed(() => {
    const shared = new Set(this.shares().map((share) => `${share.targetType}:${share.target.id}`));
    const friends: ShareCandidate[] = this.friends().map((friend) => ({
      targetType: 'user',
      id: friend.id,
      label: friend.username,
    }));
    const groups: ShareCandidate[] = this.groups().map((group) => ({
      targetType: 'group',
      id: group.id,
      label: group.name,
    }));
    return [...friends, ...groups].filter(
      (candidate) => !shared.has(`${candidate.targetType}:${candidate.id}`),
    );
  });

  load(sheetId: string): void {
    this.isLoading.set(true);
    forkJoin({
      shares: this.api.list(sheetId),
      friends: this.api.listFriends(),
      groups: this.api.listGroups(),
    }).subscribe({
      next: ({ shares, friends, groups }) => {
        this.shares.set(shares);
        this.friends.set(friends);
        this.groups.set(groups);
        this.isLoading.set(false);
        this.error.set(null);
      },
      error: () => {
        this.isLoading.set(false);
        this.error.set("Les partages n'ont pas pu être chargés. Réessayez.");
      },
    });
  }

  share(sheetId: string, candidate: ShareCandidate): Observable<Share> {
    return this.api
      .create(sheetId, { targetType: candidate.targetType, targetId: candidate.id })
      .pipe(tap((share) => this.shares.update((shares) => [share, ...shares])));
  }

  revoke(sheetId: string, share: Share): Observable<void> {
    return this.api
      .revoke(sheetId, share.id)
      .pipe(
        tap(() => this.shares.update((shares) => shares.filter((item) => item.id !== share.id))),
      );
  }
}
