import { HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { map, type Observable, tap } from 'rxjs';

import type {
  CreateGroupRequest,
  Group,
  Paginated,
  PublicUser,
  SharedSheet,
  UpdateGroupRequest,
} from '@studyshare/shared';

import { GroupsApi } from './groups.api';

export const GROUP_SHEETS_PAGE_SIZE = 12;

/** État des pages Groupes : mes groupes, le groupe ouvert, ses fiches et mes amis. Fourni par la page. */
@Injectable()
export class GroupsStore {
  private readonly api = inject(GroupsApi);

  readonly groups = signal<Group[]>([]);
  readonly isLoadingGroups = signal(false);
  readonly groupsError = signal<string | null>(null);

  readonly group = signal<Group | null>(null);
  readonly groupError = signal<string | null>(null);
  readonly sheets = signal<Paginated<SharedSheet> | null>(null);
  readonly friends = signal<PublicUser[]>([]);

  loadGroups(): void {
    this.isLoadingGroups.set(true);
    this.api.list().subscribe({
      next: (groups) => {
        this.groups.set(groups);
        this.isLoadingGroups.set(false);
        this.groupsError.set(null);
      },
      error: () => {
        this.isLoadingGroups.set(false);
        this.groupsError.set("Vos groupes n'ont pas pu être chargés. Réessayez.");
      },
    });
  }

  /** Charge un groupe, ses fiches (première page) et mes amis (pour ajouter des membres). */
  loadGroup(groupId: string): void {
    this.group.set(null);
    this.groupError.set(null);
    this.sheets.set(null);
    this.api.get(groupId).subscribe({
      next: (group) => this.group.set(group),
      error: (error: unknown) =>
        this.groupError.set(
          error instanceof HttpErrorResponse && [400, 404].includes(error.status)
            ? 'Groupe introuvable.'
            : "Le groupe n'a pas pu être chargé. Réessayez.",
        ),
    });
    this.loadSheets(groupId, 1);
    this.api.listFriends().subscribe({
      next: (friends) => this.friends.set(friends),
      error: () => this.friends.set([]),
    });
  }

  loadSheets(groupId: string, page: number): void {
    this.api.listSheets(groupId, page, GROUP_SHEETS_PAGE_SIZE).subscribe({
      next: (sheets) => this.sheets.set(sheets),
      error: () => this.sheets.set(null),
    });
  }

  create(request: CreateGroupRequest): Observable<Group> {
    return this.api
      .create(request)
      .pipe(
        tap((group) =>
          this.groups.update((groups) =>
            [...groups, group].sort((a, b) => a.name.localeCompare(b.name)),
          ),
        ),
      );
  }

  update(groupId: string, changes: UpdateGroupRequest): Observable<Group> {
    return this.api.update(groupId, changes).pipe(tap((group) => this.group.set(group)));
  }

  delete(groupId: string): Observable<void> {
    return this.api.delete(groupId);
  }

  addMember(groupId: string, userId: string): Observable<Group> {
    return this.api.addMember(groupId, userId).pipe(tap((group) => this.group.set(group)));
  }

  /** Retire un membre (ou moi-même : je quitte le groupe). */
  removeMember(groupId: string, userId: string): Observable<void> {
    return this.api.removeMember(groupId, userId).pipe(
      tap(() =>
        this.group.update((group) =>
          group
            ? { ...group, members: group.members.filter((member) => member.id !== userId) }
            : group,
        ),
      ),
      map(() => undefined),
    );
  }
}
