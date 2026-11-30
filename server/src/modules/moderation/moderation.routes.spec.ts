import request from 'supertest';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { REPORT_THRESHOLD } from '@studyshare/shared';

import { createApp } from '../../app.js';
import { authHeader, createSheet, createUser, type TestUser } from '../../tests/factories.js';
import type { SheetDocument } from '../sheets/sheet.model.js';
import { SheetModel } from '../sheets/sheet.model.js';
import { ReportModel } from './report.model.js';

const app = createApp();

let owner: TestUser;
let moderator: TestUser;
let sheet: SheetDocument;

beforeAll(async () => {
  // L'index unique (un signalement par personne et par fiche) doit exister.
  await ReportModel.init();
});

beforeEach(async () => {
  owner = await createUser({ username: 'lea' });
  moderator = await createUser({ username: 'modo', role: 'moderator' });
  sheet = await createSheet(owner.user, {
    title: 'Fiche signalée',
    status: 'published',
    visibility: 'public',
  });
});

function report(as: TestUser, sheetId = sheet.id, body: object = { reason: 'spam' }) {
  return request(app).post(`/api/sheets/${sheetId}/reports`).set(authHeader(as.token)).send(body);
}

async function reportUntilThreshold(): Promise<void> {
  for (let index = 0; index < REPORT_THRESHOLD; index += 1) {
    await report(await createUser());
  }
}

async function statusOf(sheetId = sheet.id): Promise<string | undefined> {
  return (await SheetModel.findById(sheetId))?.status;
}

describe('POST /api/sheets/:sheetId/reports', () => {
  it('enregistre un signalement, la fiche reste publiée sous le seuil', async () => {
    const reporter = await createUser();

    const response = await report(reporter, sheet.id, { reason: 'copyright', comment: '  Copie ' });

    expect(response.status).toBe(201);
    expect(response.body).toEqual({ id: expect.any(String), sheetStatus: 'published' });
    const saved = await ReportModel.findById(response.body.id);
    expect(saved).toMatchObject({ reason: 'copyright', comment: 'Copie', status: 'open' });
  });

  it(`passe la fiche à « signalée » au ${REPORT_THRESHOLD}e signalement`, async () => {
    for (let index = 1; index < REPORT_THRESHOLD; index += 1) {
      await report(await createUser());
    }

    const last = await report(await createUser());

    expect(last.body.sheetStatus).toBe('reported');
    expect(await statusOf()).toBe('reported');
  });

  it('une fiche signalée disparaît de la recherche et des fiches récentes', async () => {
    const viewer = await createUser();
    await reportUntilThreshold();

    const recent = await request(app).get('/api/sheets/recent').set(authHeader(viewer.token));
    const search = await request(app).get('/api/sheets/search').set(authHeader(viewer.token));
    const detail = await request(app).get(`/api/sheets/${sheet.id}`).set(authHeader(viewer.token));

    expect(recent.body).toEqual([]);
    expect(search.body.total).toBe(0);
    expect(detail.status).toBe(404);
  });

  it('refuse de signaler sa propre fiche (403)', async () => {
    const response = await report(owner);

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('CANNOT_REPORT_OWN_SHEET');
  });

  it('refuse un deuxième signalement de la même personne (409)', async () => {
    const reporter = await createUser();
    await report(reporter);

    const response = await report(reporter);

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('ALREADY_REPORTED');
  });

  it('répond 404 pour une fiche que je ne peux pas voir', async () => {
    const privateSheet = await createSheet(owner.user, {
      status: 'published',
      visibility: 'private',
    });

    const response = await report(await createUser(), privateSheet.id);

    expect(response.status).toBe(404);
  });

  it('refuse un motif inconnu, un commentaire trop long ou un champ en plus (400)', async () => {
    const reporter = await createUser();

    expect((await report(reporter, sheet.id, { reason: 'boring' })).status).toBe(400);
    expect(
      (await report(reporter, sheet.id, { reason: 'spam', comment: 'a'.repeat(501) })).status,
    ).toBe(400);
    expect((await report(reporter, sheet.id, { reason: 'spam', status: 'accepted' })).status).toBe(
      400,
    );
  });

  it('exige une connexion', async () => {
    expect(
      (await request(app).post(`/api/sheets/${sheet.id}/reports`).send({ reason: 'spam' })).status,
    ).toBe(401);
  });
});

describe('GET /api/moderation/sheets', () => {
  it('liste les fiches signalées avec leurs signalements, pour les modérateurs', async () => {
    const clean = await createSheet(owner.user, { status: 'published', visibility: 'public' });
    await report(await createUser(), clean.id);
    await reportUntilThreshold();

    const response = await request(app)
      .get('/api/moderation/sheets')
      .set(authHeader(moderator.token));

    expect(response.status).toBe(200);
    expect(response.body.total).toBe(1);
    expect(response.body.items[0]).toMatchObject({
      title: 'Fiche signalée',
      status: 'reported',
      owner: { username: 'lea' },
    });
    expect(response.body.items[0].reports).toHaveLength(REPORT_THRESHOLD);
    expect(response.body.items[0].reports[0]).toMatchObject({ reason: 'spam', comment: null });
    expect(JSON.stringify(response.body)).not.toContain('email');
  });

  it('est réservée aux modérateurs (403) et exige une connexion (401)', async () => {
    expect(
      (await request(app).get('/api/moderation/sheets').set(authHeader(owner.token))).status,
    ).toBe(403);
    expect((await request(app).get('/api/moderation/sheets')).status).toBe(401);
  });
});

describe('PATCH /api/moderation/sheets/:sheetId', () => {
  function decide(decision: string, as: TestUser = moderator, sheetId = sheet.id) {
    return request(app)
      .patch(`/api/moderation/sheets/${sheetId}`)
      .set(authHeader(as.token))
      .send({ decision });
  }

  it('« restore » republie la fiche et rejette les signalements', async () => {
    await reportUntilThreshold();

    const response = await decide('restore');

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ status: 'published', archivedByModerator: false });
    expect(
      await ReportModel.countDocuments({ status: 'rejected', resolvedBy: moderator.user._id }),
    ).toBe(REPORT_THRESHOLD);
  });

  it('« archive » archive la fiche : son propriétaire ne peut plus la republier', async () => {
    await reportUntilThreshold();

    const response = await decide('archive');
    const republish = await request(app)
      .patch(`/api/sheets/${sheet.id}/status`)
      .set(authHeader(owner.token))
      .send({ status: 'published' });

    expect(response.body).toMatchObject({ status: 'archived', archivedByModerator: true });
    expect(await ReportModel.countDocuments({ status: 'accepted' })).toBe(REPORT_THRESHOLD);
    expect(republish.status).toBe(409);
    expect(republish.body.error.code).toBe('ARCHIVED_BY_MODERATOR');
  });

  it('un modérateur voit la fiche signalée, son propriétaire aussi, mais ne peut pas la modifier', async () => {
    await reportUntilThreshold();

    const byModerator = await request(app)
      .get(`/api/sheets/${sheet.id}`)
      .set(authHeader(moderator.token));
    const edit = await request(app)
      .patch(`/api/sheets/${sheet.id}`)
      .set(authHeader(owner.token))
      .send({ title: 'Nouveau titre' });

    expect(byModerator.status).toBe(200);
    expect(edit.status).toBe(409);
    expect(edit.body.error.code).toBe('SHEET_LOCKED');
  });

  it('refuse une décision sur une fiche qui n’est pas signalée (409) ou inconnue (404)', async () => {
    const response = await decide('archive');
    const unknown = await decide('archive', moderator, '0123456789abcdef01234567');

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('INVALID_TRANSITION');
    expect(unknown.status).toBe(404);
  });

  it('refuse une décision inconnue (400) et un utilisateur qui n’est pas modérateur (403)', async () => {
    await reportUntilThreshold();

    expect((await decide('delete')).status).toBe(400);
    expect((await decide('restore', owner)).status).toBe(403);
  });

  it('après une republication, il faut de nouveaux signalements pour revenir en modération', async () => {
    await reportUntilThreshold();
    await decide('restore');

    await report(await createUser());

    expect(await statusOf()).toBe('published');
  });

  it('supprimer une fiche supprime ses signalements', async () => {
    await report(await createUser());

    await request(app).delete(`/api/sheets/${sheet.id}`).set(authHeader(owner.token));

    expect(await ReportModel.countDocuments()).toBe(0);
  });
});
