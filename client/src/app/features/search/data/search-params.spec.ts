import { describe, expect, it } from 'vitest';

import { readSearchParams, toSearchParams } from './search-params';

describe('readSearchParams', () => {
  it('lit les mots-clés, les filtres, le tri et la page', () => {
    expect(
      readSearchParams({
        q: '  jointures sql ',
        subject: 'computer-science',
        level: 'M1',
        fileType: 'pdf',
        sort: 'downloads',
        page: '3',
      }),
    ).toEqual({
      q: 'jointures sql',
      subject: 'computer-science',
      level: 'M1',
      fileType: 'pdf',
      sort: 'downloads',
      page: 3,
    });
  });

  it('ignore les valeurs inconnues ou mal formées d’une adresse modifiée à la main', () => {
    expect(
      readSearchParams({ q: '   ', subject: 'astrologie', level: 'M9', sort: 'title', page: '-2' }),
    ).toEqual({
      q: undefined,
      subject: undefined,
      level: undefined,
      fileType: undefined,
      sort: undefined,
      page: 1,
    });
    expect(readSearchParams({ page: 'abc' }).page).toBe(1);
  });

  it('coupe les mots-clés trop longs', () => {
    expect(readSearchParams({ q: 'a'.repeat(150) }).q).toHaveLength(100);
  });
});

describe('toSearchParams', () => {
  it('ne garde que les valeurs renseignées, et la page à partir de 2', () => {
    expect(toSearchParams({ q: ' sql ', subject: undefined, level: 'L3', page: 1 })).toEqual({
      q: 'sql',
      level: 'L3',
    });
    expect(toSearchParams({ q: '', fileType: 'image', sort: 'recent', page: 2 })).toEqual({
      fileType: 'image',
      sort: 'recent',
      page: 2,
    });
  });

  it('relit exactement ce qu’elle écrit', () => {
    const state = {
      q: 'sql',
      subject: 'law',
      level: 'M2',
      fileType: 'pdf',
      sort: 'recent',
      page: 4,
    } as const;

    expect(readSearchParams(toSearchParams(state))).toEqual(state);
  });
});
