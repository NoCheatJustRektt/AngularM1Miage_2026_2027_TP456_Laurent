import { beforeAll, describe, expect, it } from 'vitest';

import { createUser } from '../../tests/factories.js';
import { getRelations, sendFriendRequest } from './friend.service.js';
import { FriendshipModel, toPairKey } from './friendship.model.js';

beforeAll(async () => {
  // L'index unique sur pairKey doit exister pour que la base refuse les doublons.
  await FriendshipModel.init();
});

describe('toPairKey', () => {
  it('donne la même clé quel que soit l’ordre des deux utilisateurs', () => {
    expect(toPairKey('b', 'a')).toBe('a_b');
    expect(toPairKey('a', 'b')).toBe('a_b');
  });
});

describe('sendFriendRequest', () => {
  it('ne crée qu’un seul lien quand deux invitations croisées arrivent en même temps', async () => {
    const lea = await createUser();
    const tom = await createUser();

    const results = await Promise.all([
      sendFriendRequest(lea.user, tom.user.id),
      sendFriendRequest(tom.user, lea.user.id),
    ]);

    expect(await FriendshipModel.countDocuments()).toBe(1);
    expect(results.map((result) => result.status).sort()).toEqual(['accepted', 'pending']);
  });
});

describe('getRelations', () => {
  it('donne mon lien avec chacun, moi compris', async () => {
    const lea = await createUser();
    const tom = await createUser();
    const ines = await createUser();
    await sendFriendRequest(lea.user, tom.user.id);

    const relations = await getRelations(lea.user, [lea.user.id, tom.user.id, ines.user.id]);

    expect(Object.fromEntries(relations)).toEqual({
      [lea.user.id]: 'self',
      [tom.user.id]: 'request_sent',
      [ines.user.id]: 'none',
    });
    expect((await getRelations(tom.user, [lea.user.id])).get(lea.user.id)).toBe('request_received');
  });
});
