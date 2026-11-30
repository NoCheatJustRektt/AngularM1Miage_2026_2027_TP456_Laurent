import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';

import { GROUP_MAX_MEMBERS } from '@studyshare/shared';

import { createApp } from '../../app.js';
import {
  authHeader,
  createGroup,
  createSheet,
  createUser,
  makeFriends,
  type TestUser,
} from '../../tests/factories.js';
import { ShareModel } from '../shares/share.model.js';
import { GroupModel } from './group.model.js';

const app = createApp();

let lea: TestUser;
let tom: TestUser;
let ines: TestUser;

beforeEach(async () => {
  lea = await createUser({ username: 'lea' });
  tom = await createUser({ username: 'tom' });
  ines = await createUser({ username: 'ines' });
  await makeFriends(lea.user, tom.user);
});

const usernames = (users: { username: string }[]) => users.map((user) => user.username);

describe('POST et GET /api/groups', () => {
  it('crée un groupe dont je suis créateur et premier membre', async () => {
    const response = await request(app)
      .post('/api/groups')
      .set(authHeader(lea.token))
      .send({ name: '  BDD M1 ', description: '' });

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      name: 'BDD M1',
      description: null,
      owner: { username: 'lea' },
    });
    expect(usernames(response.body.members)).toEqual(['lea']);
  });

  it('refuse un nom trop court ou un champ en plus (400)', async () => {
    const short = await request(app)
      .post('/api/groups')
      .set(authHeader(lea.token))
      .send({ name: 'a' });
    const extra = await request(app)
      .post('/api/groups')
      .set(authHeader(lea.token))
      .send({ name: 'BDD M1', owner: tom.user.id });

    expect(short.status).toBe(400);
    expect(extra.status).toBe(400);
  });

  it('liste seulement les groupes dont je suis membre, par nom', async () => {
    await createGroup(tom.user, [lea.user], 'Réseaux');
    await createGroup(lea.user, [], 'Algorithmique');
    await createGroup(ines.user, [], 'Pas le mien');

    const response = await request(app).get('/api/groups').set(authHeader(lea.token));

    expect(response.body.map((group: { name: string }) => group.name)).toEqual([
      'Algorithmique',
      'Réseaux',
    ]);
  });

  it('ne montre un groupe qu’à ses membres (404 sinon)', async () => {
    const group = await createGroup(tom.user, [lea.user]);

    const member = await request(app).get(`/api/groups/${group.id}`).set(authHeader(lea.token));
    const outsider = await request(app).get(`/api/groups/${group.id}`).set(authHeader(ines.token));

    expect(member.status).toBe(200);
    expect(outsider.status).toBe(404);
    expect(outsider.body.error.code).toBe('GROUP_NOT_FOUND');
  });
});

describe('PATCH et DELETE /api/groups/:groupId', () => {
  it('le créateur modifie son groupe ; un membre ne peut pas (403)', async () => {
    const group = await createGroup(lea.user, [tom.user]);

    const byOwner = await request(app)
      .patch(`/api/groups/${group.id}`)
      .set(authHeader(lea.token))
      .send({ description: 'Révisions du jeudi' });
    const byMember = await request(app)
      .patch(`/api/groups/${group.id}`)
      .set(authHeader(tom.token))
      .send({ name: 'Piraté' });

    expect(byOwner.body.description).toBe('Révisions du jeudi');
    expect(byMember.status).toBe(403);
  });

  it('le créateur supprime son groupe ; un membre ne peut pas', async () => {
    const group = await createGroup(lea.user, [tom.user]);

    expect(
      (await request(app).delete(`/api/groups/${group.id}`).set(authHeader(tom.token))).status,
    ).toBe(403);
    expect(
      (await request(app).delete(`/api/groups/${group.id}`).set(authHeader(lea.token))).status,
    ).toBe(204);
    expect(await GroupModel.countDocuments()).toBe(0);
  });
});

describe('membres', () => {
  function addMember(as: TestUser, groupId: string, userId: string) {
    return request(app)
      .post(`/api/groups/${groupId}/members`)
      .set(authHeader(as.token))
      .send({ userId });
  }

  function removeMember(as: TestUser, groupId: string, userId: string) {
    return request(app)
      .delete(`/api/groups/${groupId}/members/${userId}`)
      .set(authHeader(as.token));
  }

  it('le créateur ajoute un de ses amis', async () => {
    const group = await createGroup(lea.user);

    const response = await addMember(lea, group.id, tom.user.id);

    expect(response.status).toBe(201);
    expect(usernames(response.body.members)).toEqual(['lea', 'tom']);
  });

  it('refuse un non-ami (400), un membre déjà présent (409) et un ajout par un simple membre (403)', async () => {
    const group = await createGroup(lea.user, [tom.user]);

    expect((await addMember(lea, group.id, ines.user.id)).body.error.code).toBe('NOT_A_FRIEND');
    expect((await addMember(lea, group.id, tom.user.id)).body.error.code).toBe('ALREADY_MEMBER');
    expect((await addMember(tom, group.id, lea.user.id)).status).toBe(403);
  });

  it(`refuse un ${GROUP_MAX_MEMBERS + 1}e membre (409)`, async () => {
    const group = await createGroup(lea.user);
    await GroupModel.updateOne(
      { _id: group._id },
      {
        $push: {
          members: { $each: Array.from({ length: GROUP_MAX_MEMBERS - 1 }, () => ines.user._id) },
        },
      },
    );

    const response = await addMember(lea, group.id, tom.user.id);

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('GROUP_FULL');
  });

  it('un membre quitte le groupe ; le créateur retire un membre', async () => {
    const group = await createGroup(lea.user, [tom.user, ines.user]);

    expect((await removeMember(tom, group.id, tom.user.id)).status).toBe(204);
    expect((await removeMember(lea, group.id, ines.user.id)).status).toBe(204);
    const updated = await GroupModel.findById(group._id);
    expect(updated?.members.map(String)).toEqual([lea.user.id]);
  });

  it('le créateur ne peut pas partir (409) ; un membre ne retire pas un autre (403)', async () => {
    const group = await createGroup(lea.user, [tom.user, ines.user]);

    expect((await removeMember(lea, group.id, lea.user.id)).body.error.code).toBe(
      'OWNER_CANNOT_LEAVE',
    );
    expect((await removeMember(tom, group.id, ines.user.id)).status).toBe(403);
  });

  it('répond 404 pour quelqu’un qui n’est pas membre', async () => {
    const group = await createGroup(lea.user, [tom.user]);

    const response = await removeMember(lea, group.id, ines.user.id);

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('MEMBER_NOT_FOUND');
  });
});

describe('GET /api/groups/:groupId/sheets', () => {
  it('liste les fiches publiées partagées avec le groupe, pour ses membres seulement', async () => {
    const group = await createGroup(lea.user, [tom.user], 'BDD M1');
    const published = await createSheet(lea.user, { title: 'Publiée', status: 'published' });
    const draft = await createSheet(lea.user, { title: 'Brouillon', status: 'draft' });
    for (const sheet of [published, draft]) {
      await ShareModel.create({
        sheet: sheet._id,
        sharedBy: lea.user._id,
        targetType: 'group',
        targetGroup: group._id,
      });
    }

    const member = await request(app)
      .get(`/api/groups/${group.id}/sheets`)
      .set(authHeader(tom.token));
    const outsider = await request(app)
      .get(`/api/groups/${group.id}/sheets`)
      .set(authHeader(ines.token));

    expect(member.body).toMatchObject({
      total: 1,
      items: [{ title: 'Publiée', sharedBy: { username: 'lea' }, sharedVia: { name: 'BDD M1' } }],
    });
    expect(outsider.status).toBe(404);
  });
});
