import type { Params } from '@angular/router';

import {
  FILE_TYPE_FILTERS,
  LEVELS,
  SEARCH_QUERY_MAX_LENGTH,
  SHEET_SORTS,
  type SheetSearchQuery,
  SUBJECTS,
} from '@studyshare/shared';

/** Recherche lue dans l'adresse de la page : la page vaut toujours au moins 1. */
export type SearchState = SheetSearchQuery & { page: number };

function pick<T extends string>(allowed: readonly T[], value: unknown): T | undefined {
  return allowed.includes(value as T) ? (value as T) : undefined;
}

function readText(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const text = value.trim().slice(0, SEARCH_QUERY_MAX_LENGTH);
  return text === '' ? undefined : text;
}

function readPage(value: unknown): number {
  const page = Number(value);
  return Number.isInteger(page) && page > 0 ? page : 1;
}

/**
 * Lit la recherche dans les paramètres de l'adresse (?q=sql&subject=…&page=2).
 * Une valeur inconnue est ignorée : une adresse modifiée à la main ne casse pas la page.
 */
export function readSearchParams(params: Params): SearchState {
  return {
    q: readText(params['q']),
    subject: pick(SUBJECTS, params['subject']),
    level: pick(LEVELS, params['level']),
    fileType: pick(FILE_TYPE_FILTERS, params['fileType']),
    sort: pick(SHEET_SORTS, params['sort']),
    page: readPage(params['page']),
  };
}

/** Paramètres d'adresse d'une recherche : seules les valeurs renseignées y figurent. */
export function toSearchParams(state: SheetSearchQuery): Params {
  const params: Params = {};
  const q = readText(state.q);
  if (q) params['q'] = q;
  if (state.subject) params['subject'] = state.subject;
  if (state.level) params['level'] = state.level;
  if (state.fileType) params['fileType'] = state.fileType;
  if (state.sort) params['sort'] = state.sort;
  if (state.page && state.page > 1) params['page'] = state.page;
  return params;
}
