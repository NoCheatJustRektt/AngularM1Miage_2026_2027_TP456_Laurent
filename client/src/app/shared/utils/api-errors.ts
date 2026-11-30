import { HttpErrorResponse } from '@angular/common/http';

import type { ApiError } from '@studyshare/shared';

/** Le contenu `{ code, message, details }` d'une erreur de l'API, s'il y en a un. */
export function getApiError(error: unknown): ApiError['error'] | null {
  if (!(error instanceof HttpErrorResponse)) return null;
  const body = error.error as Partial<ApiError> | null;
  return body?.error?.code ? body.error : null;
}

/** Message à afficher pour une erreur de l'API, ou le message par défaut fourni. */
export function getApiErrorMessage(error: unknown, fallback: string): string {
  return getApiError(error)?.message ?? fallback;
}
