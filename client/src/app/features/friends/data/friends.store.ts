import { inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, forkJoin, map, type Observable, of, Subject, switchMap, tap } from 'rxjs';

import {
  type FriendRequest,
  type FriendRequestResponse,
  type PublicUser,
  USER_SEARCH_MIN_LENGTH,
  type UserRelation,
  type UserSearchResult,
} from '@studyshare/shared';

import { FriendsApi } from './friends.api';

/**
 * État de la page Amis : mes amis, mes invitations et la recherche d'utilisateurs.
 * Fourni par la page (une instance par page).
 */
@Injectable()
export class FriendsStore {
  private readonly api = inject(FriendsApi);
  private readonly searches = new Subject<string>();

  readonly friends = signal<PublicUser[]>([]);
  readonly received = signal<FriendRequest[]>([]);
  readonly sent = signal<FriendRequest[]>([]);
  readonly isLoading = signal(false);
  readonly error = signal<string | null>(null);

  /** `null` tant qu'aucune recherche (d'au moins 2 caractères) n'a été faite. */
  readonly searchResults = signal<UserSearchResult[] | null>(null);
  readonly isSearching = signal(false);

  constructor() {
    this.searches
      .pipe(
        switchMap((query) =>
          query.length < USER_SEARCH_MIN_LENGTH
            ? of(null)
            : this.api.searchUsers(query).pipe(catchError(() => of<UserSearchResult[]>([]))),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((results) => {
        this.isSearching.set(false);
        this.searchResults.set(results);
      });
  }

  /** Charge mes amis et mes invitations reçues et envoyées. */
  load(): void {
    this.isLoading.set(true);
    this.fetchLists().subscribe({
      next: () => {
        this.isLoading.set(false);
        this.error.set(null);
      },
      error: () => {
        this.isLoading.set(false);
        this.error.set("Vos amis n'ont pas pu être chargés. Réessayez.");
      },
    });
  }

  search(query: string): void {
    const trimmed = query.trim();
    this.isSearching.set(trimmed.length >= USER_SEARCH_MIN_LENGTH);
    this.searches.next(trimmed);
  }

  /** Invite un utilisateur (ou accepte son invitation s'il m'avait invité). */
  invite(user: PublicUser): Observable<FriendRequestResponse> {
    return this.api.sendRequest(user.id).pipe(
      tap((response) => {
        this.setRelation(user.id, response.status === 'accepted' ? 'friend' : 'request_sent');
        this.refresh();
      }),
    );
  }

  accept(request: FriendRequest): Observable<void> {
    return this.api.respond(request.id, 'accept').pipe(
      tap(() => {
        this.received.update((list) => list.filter((item) => item.id !== request.id));
        this.setRelation(request.user.id, 'friend');
        this.refresh();
      }),
      map(() => undefined),
    );
  }

  decline(request: FriendRequest): Observable<void> {
    return this.api.respond(request.id, 'decline').pipe(
      tap(() => {
        this.received.update((list) => list.filter((item) => item.id !== request.id));
        this.setRelation(request.user.id, 'none');
      }),
      map(() => undefined),
    );
  }

  cancel(request: FriendRequest): Observable<void> {
    return this.api.cancel(request.id).pipe(
      tap(() => {
        this.sent.update((list) => list.filter((item) => item.id !== request.id));
        this.setRelation(request.user.id, 'none');
      }),
    );
  }

  removeFriend(user: PublicUser): Observable<void> {
    return this.api.removeFriend(user.id).pipe(
      tap(() => {
        this.friends.update((list) => list.filter((friend) => friend.id !== user.id));
        this.setRelation(user.id, 'none');
      }),
    );
  }

  private fetchLists(): Observable<void> {
    return forkJoin({
      friends: this.api.listFriends(),
      received: this.api.listRequests('received'),
      sent: this.api.listRequests('sent'),
    }).pipe(
      tap(({ friends, received, sent }) => {
        this.friends.set(friends);
        this.received.set(received);
        this.sent.set(sent);
      }),
      map(() => undefined),
    );
  }

  /** Recharge les listes sans indicateur de chargement (après une action réussie). */
  private refresh(): void {
    this.fetchLists().subscribe({ error: () => undefined });
  }

  /** Met à jour le lien affiché dans les résultats de recherche. */
  private setRelation(userId: string, relation: UserRelation): void {
    this.searchResults.update(
      (results) =>
        results?.map((user) => (user.id === userId ? { ...user, relation } : user)) ?? null,
    );
  }
}
