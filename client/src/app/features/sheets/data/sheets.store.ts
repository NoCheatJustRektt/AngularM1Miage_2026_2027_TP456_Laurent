import { HttpErrorResponse } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { map, type Observable, tap } from 'rxjs';

import type {
  CreateReportRequest,
  CreateReportResponse,
  MySheetsResponse,
  QuotaResponse,
  Sheet,
  SheetMetadata,
  SheetStatus,
  UpdateSheetRequest,
} from '@studyshare/shared';

import { getApiErrorMessage } from '../../../shared/utils/api-errors';
import { triggerDownload } from '../../../shared/utils/download';
import { SheetsApi, type UploadEvent } from './sheets.api';

/** Onglets de « Mes fiches » ; une fiche signalée reste visible dans « Publiées ». */
export type MySheetsTab = 'drafts' | 'published' | 'archived';

export const TAB_STATUSES: Record<MySheetsTab, SheetStatus[]> = {
  drafts: ['draft'],
  published: ['published', 'reported'],
  archived: ['archived'],
};

export const MY_SHEETS_PAGE_SIZE = 12;

/** Message de confirmation après un changement d'état. */
export const STATUS_CHANGE_MESSAGES: Record<SheetStatus, string> = {
  draft: 'Fiche repassée en brouillon.',
  published: 'Fiche publiée.',
  archived: 'Fiche archivée.',
  reported: 'Fiche signalée.',
};

interface MySheetsState {
  tab: MySheetsTab;
  response: MySheetsResponse | null;
  isLoading: boolean;
  error: string | null;
}

interface CurrentSheetState {
  sheet: Sheet | null;
  isLoading: boolean;
  /** Message affiché si la fiche n'a pas pu être chargée (introuvable, erreur). */
  error: string | null;
}

/** État des fiches : liste « Mes fiches », quota, fiche ouverte, et actions sur les fiches. */
@Injectable({ providedIn: 'root' })
export class SheetsStore {
  private readonly api = inject(SheetsApi);

  private readonly mySheetsState = signal<MySheetsState>({
    tab: 'drafts',
    response: null,
    isLoading: false,
    error: null,
  });
  private readonly currentState = signal<CurrentSheetState>({
    sheet: null,
    isLoading: false,
    error: null,
  });

  readonly tab = computed(() => this.mySheetsState().tab);
  readonly mySheets = computed(() => this.mySheetsState().response?.items ?? []);
  readonly myPage = computed(() => this.mySheetsState().response?.page ?? 1);
  readonly myTotal = computed(() => this.mySheetsState().response?.total ?? 0);
  readonly myCounts = computed(() => this.mySheetsState().response?.counts ?? null);
  readonly isLoadingMySheets = computed(() => this.mySheetsState().isLoading);
  readonly mySheetsError = computed(() => this.mySheetsState().error);

  readonly quota = signal<QuotaResponse | null>(null);

  readonly currentSheet = computed(() => this.currentState().sheet);
  readonly isLoadingSheet = computed(() => this.currentState().isLoading);
  readonly currentSheetError = computed(() => this.currentState().error);

  /** Charge une page de « Mes fiches » pour l'onglet demandé. */
  loadMySheets(tab: MySheetsTab = this.tab(), page = 1): void {
    this.mySheetsState.update((state) => ({ ...state, tab, isLoading: true, error: null }));
    this.api.listMine({ status: TAB_STATUSES[tab], page, limit: MY_SHEETS_PAGE_SIZE }).subscribe({
      next: (response) => this.mySheetsState.set({ tab, response, isLoading: false, error: null }),
      error: (error: unknown) =>
        this.mySheetsState.update((state) => ({
          ...state,
          isLoading: false,
          error: getApiErrorMessage(error, 'Impossible de charger vos fiches.'),
        })),
    });
  }

  loadQuota(): void {
    this.api.getQuota().subscribe({ next: (quota) => this.quota.set(quota) });
  }

  /** Charge une fiche pour la page de détail ou de modification. */
  loadSheet(sheetId: string): void {
    this.currentState.set({ sheet: null, isLoading: true, error: null });
    this.api.get(sheetId).subscribe({
      next: (sheet) => this.currentState.set({ sheet, isLoading: false, error: null }),
      error: (error: unknown) =>
        this.currentState.set({
          sheet: null,
          isLoading: false,
          error:
            error instanceof HttpErrorResponse && (error.status === 404 || error.status === 400)
              ? 'Fiche introuvable.'
              : getApiErrorMessage(error, 'Impossible de charger la fiche.'),
        }),
    });
  }

  create(metadata: SheetMetadata, files: File[]): Observable<UploadEvent> {
    return this.api.create(metadata, files).pipe(tap((event) => this.afterUpload(event)));
  }

  update(sheetId: string, changes: UpdateSheetRequest): Observable<Sheet> {
    return this.api.update(sheetId, changes).pipe(tap((sheet) => this.setCurrent(sheet)));
  }

  changeStatus(sheetId: string, status: SheetStatus): Observable<Sheet> {
    return this.api.changeStatus(sheetId, status).pipe(
      tap((sheet) => {
        this.setCurrent(sheet);
        this.refreshMySheets();
      }),
    );
  }

  /** Signale la fiche ; si elle part en modération, elle n'est plus visible pour moi. */
  report(sheetId: string, request: CreateReportRequest): Observable<CreateReportResponse> {
    return this.api.report(sheetId, request);
  }

  delete(sheetId: string): Observable<void> {
    return this.api.delete(sheetId).pipe(
      tap(() => {
        if (this.currentSheet()?.id === sheetId) {
          this.currentState.set({ sheet: null, isLoading: false, error: null });
        }
        this.refreshMySheets();
        this.loadQuota();
      }),
    );
  }

  addFiles(sheetId: string, files: File[]): Observable<UploadEvent> {
    return this.api.addFiles(sheetId, files).pipe(tap((event) => this.afterUpload(event)));
  }

  removeFile(sheetId: string, fileId: string): Observable<Sheet> {
    return this.api.removeFile(sheetId, fileId).pipe(
      tap((sheet) => {
        this.setCurrent(sheet);
        this.loadQuota();
      }),
    );
  }

  /** Demande un lien temporaire puis lance le téléchargement du fichier. */
  download(sheetId: string, fileId: string): Observable<void> {
    return this.api.getDownloadLink(sheetId, fileId).pipe(map(({ url }) => triggerDownload(url)));
  }

  private afterUpload(event: UploadEvent): void {
    if (event.type === 'done') {
      this.setCurrent(event.sheet);
      this.loadQuota();
    }
  }

  private setCurrent(sheet: Sheet): void {
    this.currentState.set({ sheet, isLoading: false, error: null });
  }

  private refreshMySheets(): void {
    if (this.mySheetsState().response) {
      this.loadMySheets(this.tab(), this.myPage());
    }
  }
}
