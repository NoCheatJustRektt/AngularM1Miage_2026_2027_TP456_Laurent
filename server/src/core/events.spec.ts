import { afterEach, describe, expect, it, vi } from 'vitest';

import { emit, on } from './events.js';

describe('bus d’événements', () => {
  const unsubscribers: (() => void)[] = [];

  afterEach(() => {
    for (const unsubscribe of unsubscribers.splice(0)) unsubscribe();
  });

  it('attend chaque écouteur, dans l’ordre, avant de rendre la main', async () => {
    const calls: string[] = [];
    unsubscribers.push(
      on('group.deleted', async ({ groupId }) => {
        await new Promise((resolve) => setTimeout(resolve, 5));
        calls.push(`premier ${groupId}`);
      }),
      on('group.deleted', ({ groupId }) => {
        calls.push(`second ${groupId}`);
      }),
    );

    await emit('group.deleted', { groupId: 'g1' });

    expect(calls).toEqual(['premier g1', 'second g1']);
  });

  it('n’échoue pas si un écouteur lève une erreur, et appelle les suivants', async () => {
    const next = vi.fn();
    unsubscribers.push(
      on('sheet.deleted', () => {
        throw new Error('panne');
      }),
      on('sheet.deleted', next),
    );

    await expect(emit('sheet.deleted', { sheetId: 's1' })).resolves.toBeUndefined();
    expect(next).toHaveBeenCalledWith({ sheetId: 's1' });
  });

  it('n’appelle plus un écouteur désabonné', async () => {
    const listener = vi.fn();
    const unsubscribe = on('friendship.removed', listener);

    unsubscribe();
    await emit('friendship.removed', { userId: 'u1', otherUserId: 'u2' });

    expect(listener).not.toHaveBeenCalled();
  });
});
