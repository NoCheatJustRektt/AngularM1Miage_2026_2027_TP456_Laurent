import { computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';

import type { Activity } from '@studyshare/shared';

import {
  TEST_GROUP,
  TEST_OTHER_USER,
  TEST_SHEET_SUMMARY,
  TEST_USER,
} from '../../../../../testing/fixtures';
import { AuthStore } from '../../../../core/auth/auth.store';
import { ActivityStore } from '../../data/activity.store';
import { ActivityFeedComponent } from './activity-feed.component';

const INES = { ...TEST_OTHER_USER, id: 'u3', username: 'ines' };
const ME = {
  id: TEST_USER.id,
  username: TEST_USER.username,
  program: null,
  level: null,
  bio: null,
};

const ACTIVITIES: Activity[] = [
  {
    id: 'a1',
    type: 'sheet.published',
    actor: TEST_OTHER_USER,
    sheet: TEST_SHEET_SUMMARY,
    targetUser: null,
    group: null,
    createdAt: '2026-11-30T10:15:00.000Z',
  },
  {
    id: 'a2',
    type: 'friendship.accepted',
    actor: TEST_OTHER_USER,
    sheet: null,
    targetUser: INES,
    group: null,
    createdAt: '2026-11-29T09:00:00.000Z',
  },
  {
    id: 'a3',
    type: 'group.member_added',
    actor: TEST_OTHER_USER,
    sheet: null,
    targetUser: ME,
    group: { id: TEST_GROUP.id, name: TEST_GROUP.name },
    createdAt: '2026-11-28T08:00:00.000Z',
  },
];

async function createFeed(activities: Activity[] = ACTIVITIES, total = activities.length) {
  const list = signal(activities);
  const store = {
    activities: list,
    total: signal(total),
    isLoading: signal(false),
    error: signal<string | null>(null),
    hasMore: computed(() => list().length < total),
    load: vi.fn(),
    loadMore: vi.fn(),
  };
  TestBed.configureTestingModule({
    imports: [ActivityFeedComponent],
    providers: [provideRouter([]), { provide: AuthStore, useValue: { user: signal(TEST_USER) } }],
  });
  TestBed.overrideComponent(ActivityFeedComponent, {
    set: { providers: [{ provide: ActivityStore, useValue: store }] },
  });
  const fixture = TestBed.createComponent(ActivityFeedComponent);
  await fixture.whenStable();
  return { fixture, store, element: fixture.nativeElement as HTMLElement };
}

const texts = (element: HTMLElement) =>
  Array.from(element.querySelectorAll('.text')).map((text) =>
    text.textContent?.replace(/\s+/g, ' ').trim(),
  );

describe('ActivityFeedComponent', () => {
  it('charge le fil et décrit chaque activité en français', async () => {
    const { store, element } = await createFeed();

    expect(store.load).toHaveBeenCalled();
    expect(texts(element)).toEqual([
      'tom.dupont a publié « Jointures SQL »',
      'tom.dupont et ines sont maintenant amis',
      'tom.dupont vous a ajouté au groupe BDD M1',
    ]);
  });

  it('met des liens vers les profils, la fiche et le groupe, et date chaque activité', async () => {
    const { element } = await createFeed();
    const hrefs = Array.from(element.querySelectorAll('.text a')).map((link) =>
      link.getAttribute('href'),
    );

    expect(hrefs).toContain(`/sheets/${TEST_SHEET_SUMMARY.id}`);
    expect(hrefs).toContain(`/users/${TEST_OTHER_USER.id}`);
    expect(hrefs).toContain(`/groups/${TEST_GROUP.id}`);
    expect(element.querySelector('time')?.getAttribute('datetime')).toBe(
      '2026-11-30T10:15:00.000Z',
    );
  });

  it('dit « vous » quand la nouvelle amitié me concerne', async () => {
    const { element } = await createFeed([{ ...ACTIVITIES[1]!, targetUser: ME }]);

    expect(texts(element)).toEqual(['tom.dupont et vous êtes maintenant amis']);
  });

  it('propose « Voir plus » tant que tout n’est pas affiché', async () => {
    const { store, element } = await createFeed(ACTIVITIES, 10);

    Array.from(element.querySelectorAll<HTMLButtonElement>('button'))
      .find((button) => button.textContent?.includes('Voir plus'))
      ?.click();

    expect(store.loadMore).toHaveBeenCalled();
  });

  it('invite à trouver des amis quand le fil est vide', async () => {
    const { element } = await createFeed([]);

    expect(element.textContent).toContain('Aucune activité récente de vos amis.');
    expect(element.querySelector('a')?.getAttribute('href')).toBe('/friends');
  });
});
