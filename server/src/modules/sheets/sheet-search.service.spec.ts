import { beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { DEFAULT_PAGE_SIZE } from '@studyshare/shared';

import { createSheet, createUser, type TestUser } from '../../tests/factories.js';
import { UserModel } from '../users/user.model.js';
import { SheetModel } from './sheet.model.js';
import { searchSheetsQuerySchema } from './sheet.schemas.js';
import { listRecentSheets, searchSheets } from './sheet-search.service.js';

let lea: TestUser;
let tom: TestUser;

/** Paramètres de recherche tels que le schéma les produit (valeurs par défaut comprises). */
const query = (params: Record<string, unknown> = {}) => searchSheetsQuerySchema.parse(params);

const titlesOf = (sheets: { title: string }[]) => sheets.map((sheet) => sheet.title);

const daysAgo = (days: number) => new Date(Date.now() - days * 24 * 60 * 60 * 1000);

beforeAll(async () => {
  // La recherche plein texte exige que l'index texte soit construit.
  await SheetModel.init();
});

beforeEach(async () => {
  lea = await createUser({ username: 'lea' });
  tom = await createUser({ username: 'tom' });
});

describe('listRecentSheets', () => {
  it('renvoie les fiches publiques publiées, les plus récentes d’abord', async () => {
    await createSheet(tom.user, {
      title: 'Ancienne',
      status: 'published',
      visibility: 'public',
      publishedAt: daysAgo(3),
    });
    await createSheet(tom.user, {
      title: 'Récente',
      status: 'published',
      visibility: 'public',
      publishedAt: daysAgo(1),
    });

    const sheets = await listRecentSheets(12);

    expect(titlesOf(sheets)).toEqual(['Récente', 'Ancienne']);
    expect(sheets[0]?.owner.username).toBe('tom');
  });

  it('n’affiche jamais une fiche privée, un brouillon, une fiche signalée ou archivée', async () => {
    await createSheet(tom.user, { title: 'Privée', status: 'published', visibility: 'private' });
    await createSheet(tom.user, { title: 'Brouillon', status: 'draft', visibility: 'public' });
    await createSheet(tom.user, { title: 'Signalée', status: 'reported', visibility: 'public' });
    await createSheet(tom.user, { title: 'Archivée', status: 'archived', visibility: 'public' });

    expect(await listRecentSheets(12)).toEqual([]);
  });

  it('respecte la limite demandée', async () => {
    for (let index = 0; index < 3; index += 1) {
      await createSheet(tom.user, { status: 'published', visibility: 'public' });
    }

    expect(await listRecentSheets(2)).toHaveLength(2);
  });

  it('ignore une fiche dont l’auteur n’existe plus', async () => {
    await createSheet(tom.user, { status: 'published', visibility: 'public' });
    await UserModel.deleteOne({ _id: tom.user._id });

    expect(await listRecentSheets(12)).toEqual([]);
  });
});

describe('searchSheets : règle d’accès', () => {
  it('ne montre que les fiches publiées publiques des autres et mes fiches publiées', async () => {
    await createSheet(tom.user, {
      title: 'Publique de Tom',
      status: 'published',
      visibility: 'public',
    });
    await createSheet(tom.user, {
      title: 'Privée de Tom',
      status: 'published',
      visibility: 'private',
    });
    await createSheet(tom.user, {
      title: 'Brouillon de Tom',
      status: 'draft',
      visibility: 'public',
    });
    await createSheet(tom.user, {
      title: 'Signalée de Tom',
      status: 'reported',
      visibility: 'public',
    });
    await createSheet(tom.user, {
      title: 'Archivée de Tom',
      status: 'archived',
      visibility: 'public',
    });
    await createSheet(lea.user, { title: 'Ma privée', status: 'published', visibility: 'private' });
    await createSheet(lea.user, { title: 'Mon brouillon', status: 'draft', visibility: 'private' });

    const result = await searchSheets(lea.user, query());

    expect(titlesOf(result.items).sort()).toEqual(['Ma privée', 'Publique de Tom']);
    expect(result.total).toBe(2);
  });

  it('ne montre pas non plus les fiches signalées à un modérateur', async () => {
    const moderator = await createUser({ role: 'moderator' });
    await createSheet(tom.user, { status: 'reported', visibility: 'public' });

    expect((await searchSheets(moderator.user, query())).items).toEqual([]);
  });
});

describe('searchSheets : mots-clés', () => {
  beforeEach(async () => {
    await createSheet(tom.user, {
      title: 'Jointures SQL',
      tags: ['sql', 'bdd'],
      status: 'published',
      visibility: 'public',
    });
    await createSheet(tom.user, {
      title: 'Intégrales',
      description: 'Méthodes de calcul et exemples de jointures entre courbes',
      tags: ['analyse'],
      subject: 'mathematics',
      status: 'published',
      visibility: 'public',
    });
    await createSheet(tom.user, {
      title: 'Normalisation',
      tags: ['bdd'],
      status: 'published',
      visibility: 'public',
    });
  });

  it('cherche dans le titre, les mots-clés et la description, sans tenir compte du pluriel', async () => {
    expect(titlesOf((await searchSheets(lea.user, query({ q: 'jointure' }))).items)).toEqual([
      'Jointures SQL',
      'Intégrales',
    ]);
    expect(titlesOf((await searchSheets(lea.user, query({ q: 'bdd' }))).items).sort()).toEqual([
      'Jointures SQL',
      'Normalisation',
    ]);
  });

  it('trie par pertinence quand des mots-clés sont donnés : le titre compte plus que la description', async () => {
    const result = await searchSheets(lea.user, query({ q: 'jointures' }));

    expect(titlesOf(result.items)).toEqual(['Jointures SQL', 'Intégrales']);
  });

  it('ne renvoie rien quand aucun mot ne correspond', async () => {
    const result = await searchSheets(lea.user, query({ q: 'chimie' }));

    expect(result).toEqual({ items: [], page: 1, limit: DEFAULT_PAGE_SIZE, total: 0 });
  });

  it('applique la règle d’accès même avec des mots-clés', async () => {
    await createSheet(tom.user, {
      title: 'Jointures avancées',
      status: 'published',
      visibility: 'private',
    });

    const result = await searchSheets(lea.user, query({ q: 'jointures' }));

    expect(titlesOf(result.items)).not.toContain('Jointures avancées');
  });
});

describe('searchSheets : filtres, tri et pagination', () => {
  it('filtre par matière, niveau et type de fichier', async () => {
    await createSheet(tom.user, {
      title: 'Info M1 PDF',
      status: 'published',
      visibility: 'public',
    });
    await createSheet(tom.user, {
      title: 'Maths L2',
      subject: 'mathematics',
      level: 'L2',
      status: 'published',
      visibility: 'public',
    });
    await createSheet(tom.user, {
      title: 'Info M1 image',
      mimeType: 'image/png',
      status: 'published',
      visibility: 'public',
    });

    expect(
      titlesOf((await searchSheets(lea.user, query({ subject: 'mathematics' }))).items),
    ).toEqual(['Maths L2']);
    expect(
      titlesOf((await searchSheets(lea.user, query({ level: 'M1', fileType: 'pdf' }))).items),
    ).toEqual(['Info M1 PDF']);
    expect(titlesOf((await searchSheets(lea.user, query({ fileType: 'image' }))).items)).toEqual([
      'Info M1 image',
    ]);
  });

  it('trie par date sans mots-clés, ou par nombre de téléchargements', async () => {
    await createSheet(tom.user, {
      title: 'Fiche A',
      downloadsCount: 5,
      publishedAt: daysAgo(3),
      status: 'published',
      visibility: 'public',
    });
    await createSheet(tom.user, {
      title: 'Fiche B',
      downloadsCount: 20,
      publishedAt: daysAgo(2),
      status: 'published',
      visibility: 'public',
    });
    await createSheet(tom.user, {
      title: 'Fiche C',
      downloadsCount: 1,
      publishedAt: daysAgo(1),
      status: 'published',
      visibility: 'public',
    });

    expect(titlesOf((await searchSheets(lea.user, query())).items)).toEqual([
      'Fiche C',
      'Fiche B',
      'Fiche A',
    ]);
    expect(titlesOf((await searchSheets(lea.user, query({ sort: 'relevance' }))).items)).toEqual([
      'Fiche C',
      'Fiche B',
      'Fiche A',
    ]);
    expect(titlesOf((await searchSheets(lea.user, query({ sort: 'downloads' }))).items)).toEqual([
      'Fiche B',
      'Fiche A',
      'Fiche C',
    ]);
  });

  it('pagine les résultats et donne le total', async () => {
    for (let index = 1; index <= 5; index += 1) {
      await createSheet(tom.user, {
        title: `Fiche ${index}`,
        publishedAt: daysAgo(index),
        status: 'published',
        visibility: 'public',
      });
    }

    const result = await searchSheets(lea.user, query({ page: '2', limit: '2' }));

    expect(titlesOf(result.items)).toEqual(['Fiche 3', 'Fiche 4']);
    expect(result).toMatchObject({ page: 2, limit: 2, total: 5 });
  });
});
