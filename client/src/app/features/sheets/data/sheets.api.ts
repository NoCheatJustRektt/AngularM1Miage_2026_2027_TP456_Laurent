import { HttpClient, type HttpEvent, HttpEventType, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { filter, map, type Observable } from 'rxjs';

import type {
  CreateReportRequest,
  CreateReportResponse,
  DownloadLinkResponse,
  MySheetsResponse,
  QuotaResponse,
  Sheet,
  SheetMetadata,
  SheetStatus,
  UpdateSheetRequest,
} from '@studyshare/shared';

import { environment } from '../../../../environments/environment';

/** Étape d'un envoi de fichiers : avancement en pourcentage, puis fiche à jour. */
export type UploadEvent = { type: 'progress'; percent: number } | { type: 'done'; sheet: Sheet };

export interface MySheetsQuery {
  status?: SheetStatus[];
  page?: number;
  limit?: number;
}

function toUploadEvents(events: Observable<HttpEvent<Sheet>>): Observable<UploadEvent> {
  return events.pipe(
    map((event): UploadEvent | null => {
      if (event.type === HttpEventType.UploadProgress) {
        const percent = event.total ? Math.round((100 * event.loaded) / event.total) : 0;
        return { type: 'progress', percent };
      }
      if (event.type === HttpEventType.Response && event.body) {
        return { type: 'done', sheet: event.body };
      }
      return null;
    }),
    filter((event): event is UploadEvent => event !== null),
  );
}

function appendFiles(formData: FormData, files: File[]): FormData {
  for (const file of files) {
    formData.append('files', file, file.name);
  }
  return formData;
}

/** Appels à /api/sheets/* (voir docs/APIs.md, « Fiches »). */
@Injectable({ providedIn: 'root' })
export class SheetsApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/sheets`;

  listMine({ status, page = 1, limit = 20 }: MySheetsQuery = {}): Observable<MySheetsResponse> {
    let params = new HttpParams().set('page', page).set('limit', limit);
    if (status && status.length > 0) {
      params = params.set('status', status.join(','));
    }
    return this.http.get<MySheetsResponse>(`${this.baseUrl}/mine`, { params });
  }

  get(sheetId: string): Observable<Sheet> {
    return this.http.get<Sheet>(`${this.baseUrl}/${sheetId}`);
  }

  /** Crée une fiche (formulaire multipart), en suivant l'avancement de l'envoi. */
  create(metadata: SheetMetadata, files: File[]): Observable<UploadEvent> {
    const formData = new FormData();
    formData.append('title', metadata.title);
    formData.append('subject', metadata.subject);
    formData.append('level', metadata.level);
    if (metadata.description) formData.append('description', metadata.description);
    if (metadata.visibility) formData.append('visibility', metadata.visibility);
    formData.append('tags', JSON.stringify(metadata.tags ?? []));
    return toUploadEvents(
      this.http.post<Sheet>(this.baseUrl, appendFiles(formData, files), {
        reportProgress: true,
        observe: 'events',
      }),
    );
  }

  update(sheetId: string, changes: UpdateSheetRequest): Observable<Sheet> {
    return this.http.patch<Sheet>(`${this.baseUrl}/${sheetId}`, changes);
  }

  changeStatus(sheetId: string, status: SheetStatus): Observable<Sheet> {
    return this.http.patch<Sheet>(`${this.baseUrl}/${sheetId}/status`, { status });
  }

  delete(sheetId: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${sheetId}`);
  }

  /** Signale une fiche (POST /api/sheets/:sheetId/reports). */
  report(sheetId: string, request: CreateReportRequest): Observable<CreateReportResponse> {
    return this.http.post<CreateReportResponse>(`${this.baseUrl}/${sheetId}/reports`, request);
  }

  addFiles(sheetId: string, files: File[]): Observable<UploadEvent> {
    return toUploadEvents(
      this.http.post<Sheet>(
        `${this.baseUrl}/${sheetId}/files`,
        appendFiles(new FormData(), files),
        {
          reportProgress: true,
          observe: 'events',
        },
      ),
    );
  }

  removeFile(sheetId: string, fileId: string): Observable<Sheet> {
    return this.http.delete<Sheet>(`${this.baseUrl}/${sheetId}/files/${fileId}`);
  }

  getDownloadLink(sheetId: string, fileId: string): Observable<DownloadLinkResponse> {
    return this.http.get<DownloadLinkResponse>(
      `${this.baseUrl}/${sheetId}/files/${fileId}/download`,
    );
  }

  /** Espace utilisé par mes fichiers (route /api/users/me/quota). */
  getQuota(): Observable<QuotaResponse> {
    return this.http.get<QuotaResponse>(`${environment.apiUrl}/users/me/quota`);
  }
}
