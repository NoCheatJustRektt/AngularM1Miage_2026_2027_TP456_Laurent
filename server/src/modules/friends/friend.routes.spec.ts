import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';

import { createApp } from '../../app.js';
import { authHeader, createUser, type TestUser } from '../../tests/factories.js';
import { FriendshipModel, toPairKey } from './friendship.model.js';

const app = createApp();

let lea: TestUser;
let tom: TestUser;
let ines: TestUser;

beforeEach(async () => {
  lea = await createUser({ username: 'lea' });
  tom = await createUser({ username: 'tom' });
  ines = await createUser({ username: 'ines' });
});

function invite(from: TestUser, to: TestUser | string) {
  return request(app)
    .post('/api/friends/requests')
    .set(authHeader(from.token))
    .send({ userId: typeof to === 'string' ? to : to.user.id });
}

function respond(as: TestUser, requestId: string, action: 'accept' | 'decline') {
  return request(app)
    .patch(`/api/friends/requests/${requestId}`)
    .set(authHeader(as.token))
    .send({ action });
}

async function makeFriends(a: TestUser, b: TestUser): Promise<void> {
  const sent = await invite(a, b);
  await respond(b, sent.body.id, 'accept');
}

function usernames(users: { username: string }[]): string[] {
  return users.map((user) => user.username);
}

describe('POST /api/friends/requests', () => {
  it('envoie une invitation en attente', async () => {
    const response = await invite(lea, tom);

    expect(response.status).toBe(201);
    expect(response.body).toEqual({ id: expect.any(String), status: 'pending' });
  });

  it('refuse de s’inviter soi-même (400)', async () => {
    const response = await invite(lea, lea);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('CANNOT_FRIEND_SELF');
  });

  it('répond 404 pour un utilisateur inconnu', async () => {
    const response = await invite(lea, '0123456789abcdef01234567');

    expect(response.body.error.code).toBe('USER_NOT_FOUND');
  });

  it('refuse une deuxième invitation dans le même sens (409)', async () => {
    await invite(lea, tom);

    const response = await invite(lea, tom);

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('REQUEST_PENDING');
  });

  it('accepte directement une invitation croisée', async () => {
    await invite(lea, tom);

    const response = await invite(tom, lea);

    expect(response.status).toBe(201);
    expect(response.body.status).toBe('accepted');
    expect(await FriendshipModel.countDocuments()).toBe(1);
  });

  it('refuse d’inviter un ami (409)', async () => {
    await makeFriends(lea, tom);

    const response = await invite(tom, lea);

    expect(response.body.error.code).toBe('ALREADY_FRIENDS');
  });

  it('permet de réinviter après un refus, avec le même lien', async () => {
    const sent = await invite(lea, tom);
    await respond(tom, sent.body.id, 'decline');

    const again = await invite(lea, tom);

    expect(again.status).toBe(201);
    expect(again.body).toEqual({ id: sent.body.id, status: 'pending' });
  });

  it('refuse un identifiant mal formé ou un champ en plus (400)', async () => {
    expect((await invite(lea, 'pas-un-id')).status).toBe(400);
    const extra = await request(app)
      .post('/api/friends/requests')
      .set(authHeader(lea.token))
      .send({ userId: tom.user.id, status: 'accepted' });
    expect(extra.status).toBe(400);
  });

  it('exige une connexion', async () => {
    expect((await request(app).post('/api/friends/requests').send({})).status).toBe(401);
  });
});

describe('GET /api/friends/requests', () => {
  it('liste les invitations reçues (par défaut) et envoyées, avec l’autre personne', async () => {
    await invite(tom, lea);
    await invite(lea, ines);

    const received = await request(app).get('/api/friends/requests').set(authHeader(lea.token));
    const sent = await request(app)
      .get('/api/friends/requests?direction=sent')
      .set(authHeader(lea.token));

    expect(received.body).toEqual([
      {
        id: expect.any(String),
        user: expect.objectContaining({ username: 'tom' }),
        createdAt: expect.any(String),
      },
    ]);
    expect(usernames(sent.body.map((item: { user: { username: string } }) => item.user))).toEqual([
      'ines',
    ]);
    expect(JSON.stringify(received.body)).not.toContain('email');
  });

  it('n’affiche plus une invitation acceptée ou refusée', async () => {
    const sent = await invite(tom, lea);
    await respond(lea, sent.body.id, 'decline');

    const received = await request(app).get('/api/friends/requests').set(authHeader(lea.token));

    expect(received.body).toEqual([]);
  });

  it('refuse un sens inconnu (400)', async () => {
    const response = await request(app)
      .get('/api/friends/requests?direction=all')
      .set(authHeader(lea.token));

    expect(response.status).toBe(400);
  });
});

describe('PATCH /api/friends/requests/:requestId', () => {
  it('accepte une invitation reçue : nous devenons amis', async () => {
    const sent = await invite(tom, lea);

    const response = await respond(lea, sent.body.id, 'accept');
    const friends = await request(app).get('/api/friends').set(authHeader(tom.token));

    expect(response.body).toEqual({ id: sent.body.id, status: 'accepted' });
    expect(usernames(friends.body)).toEqual(['lea']);
  });

  it('refuse une invitation reçue', async () => {
    const sent = await invite(tom, lea);

    const response = await respond(lea, sent.body.id, 'decline');

    expect(response.body.status).toBe('declined');
  });

  it('ne laisse pas l’expéditeur répondre à sa propre invitation (404)', async () => {
    const sent = await invite(tom, lea);

    const response = await respond(tom, sent.body.id, 'accept');

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('REQUEST_NOT_FOUND');
  });

  it('ne laisse pas un tiers répondre, ni répondre deux fois (404)', async () => {
    const sent = await invite(tom, lea);

    expect((await respond(ines, sent.body.id, 'accept')).status).toBe(404);
    await respond(lea, sent.body.id, 'accept');
    expect((await respond(lea, sent.body.id, 'decline')).status).toBe(404);
  });

  it('refuse une action inconnue (400)', async () => {
    const sent = await invite(tom, lea);

    const response = await request(app)
      .patch(`/api/friends/requests/${sent.body.id}`)
      .set(authHeader(lea.token))
      .send({ action: 'ignore' });

    expect(response.status).toBe(400);
  });
});

describe('DELETE /api/friends/requests/:requestId', () => {
  it('annule une invitation envoyée', async () => {
    const sent = await invite(lea, tom);

    const response = await request(app)
      .delete(`/api/friends/requests/${sent.body.id}`)
      .set(authHeader(lea.token));

    expect(response.status).toBe(204);
    expect(await FriendshipModel.countDocuments()).toBe(0);
  });

  it('ne laisse pas le destinataire annuler (404)', async () => {
    const sent = await invite(lea, tom);

    const response = await request(app)
      .delete(`/api/friends/requests/${sent.body.id}`)
      .set(authHeader(tom.token));

    expect(response.status).toBe(404);
  });
});

describe('GET /api/friends et DELETE /api/friends/:userId', () => {
  it('liste mes amis par nom, sans les invitations en attente', async () => {
    await makeFriends(lea, tom);
    await makeFriends(ines, lea);
    const other = await createUser({ username: 'zoe' });
    await invite(lea, other);

    const response = await request(app).get('/api/friends').set(authHeader(lea.token));

    expect(usernames(response.body)).toEqual(['ines', 'tom']);
  });

  it('retire un ami dans les deux sens', async () => {
    await makeFriends(lea, tom);

    const response = await request(app)
      .delete(`/api/friends/${tom.user.id}`)
      .set(authHeader(lea.token));
    const tomFriends = await request(app).get('/api/friends').set(authHeader(tom.token));

    expect(response.status).toBe(204);
    expect(tomFriends.body).toEqual([]);
    expect(
      await FriendshipModel.findOne({ pairKey: toPairKey(lea.user.id, tom.user.id) }),
    ).toBeNull();
  });

  it('répond 404 pour quelqu’un qui n’est pas mon ami, même avec une invitation en attente', async () => {
    await invite(lea, tom);

    const response = await request(app)
      .delete(`/api/friends/${tom.user.id}`)
      .set(authHeader(lea.token));

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('NOT_FRIENDS');
  });

  it('exige une connexion', async () => {
    expect((await request(app).get('/api/friends')).status).toBe(401);
  });
});
