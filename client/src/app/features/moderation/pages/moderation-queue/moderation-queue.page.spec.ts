import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';

import type { ModerationSheet } from '@studyshare/shared';

import { TEST_OTHER_USER, TEST_SHEET, TEST_SHEET_SUMMARY } from '../../../../../testing/fixtures';
import { NotificationService } from '../../../../core/notifications/notification.service';
import { ModerationStore } from '../../data/moderation.store';
import { ModerationQueuePage } from './moderation-queue.page';

const REPORTED: ModerationSheet = {
  ...TEST_SHEET_SUMMARY,
  status: 'reported',
  reports: [
    {
      reason: 'copyright',
      comment: 'Recopié d’un manuel',
      reporter: TEST_OTHER_USER,
      createdAt: '2026-11-30T10:00:00.000Z',
    },
  ],
};

async function createPage(sheets: ModerationSheet[] = [REPORTED], confirm = true) {
  const store = {
    sheets: signal(sheets),
    total: signal(sheets.length),
    page: signal(1),
    isLoading: signal(false),
    error: signal<string | null>(null),
    load: vi.fn(),
    decide: vi.fn(() => of({ ...TEST_SHEET, status: 'published' })),
  };
  const notifications = { success: vi.fn(), error: vi.fn() };
  const dialog = { open: vi.fn(() => ({ afterClosed: () => of(confirm) })) };
  TestBed.configureTestingModule({
    imports: [ModerationQueuePage],
    providers: [
      provideRouter([]),
      { provide: NotificationService, useValue: notifications },
      { provide: MatDialog, useValue: dialog },
    ],
  });
  TestBed.overrideComponent(ModerationQueuePage, {
    set: { providers: [{ provide: ModerationStore, useValue: store }] },
  });
  const fixture = TestBed.createComponent(ModerationQueuePage);
  await fixture.whenStable();
  return { store, notifications, dialog, element: fixture.nativeElement as HTMLElement };
}

function clickButton(element: HTMLElement, label: string): void {
  Array.from(element.querySelectorAll<HTMLButtonElement>('button'))
    .find((button) => button.textContent?.includes(label))
    ?.click();
}

describe('ModerationQueuePage', () => {
  it('affiche chaque fiche signalée avec ses motifs, auteurs et commentaires', async () => {
    const { store, element } = await createPage();

    expect(store.load).toHaveBeenCalled();
    expect(element.querySelector('app-sheet-card')).not.toBeNull();
    const reports = element.querySelector('.reports')?.textContent ?? '';
    expect(reports).toContain('1 signalement');
    expect(reports).toContain('Droits d’auteur');
    expect(reports).toContain('par tom.dupont');
    expect(reports).toContain('« Recopié d’un manuel »');
  });

  it('republie une fiche sans confirmation', async () => {
    const { store, notifications, dialog, element } = await createPage();

    clickButton(element, 'Republier');

    expect(dialog.open).not.toHaveBeenCalled();
    expect(store.decide).toHaveBeenCalledWith(REPORTED.id, 'restore');
    expect(notifications.success).toHaveBeenCalledWith('Fiche republiée.');
  });

  it('archive une fiche après confirmation', async () => {
    const { store, dialog, element } = await createPage();

    clickButton(element, 'Archiver');

    expect(dialog.open).toHaveBeenCalled();
    expect(store.decide).toHaveBeenCalledWith(REPORTED.id, 'archive');
  });

  it('n’archive rien si la confirmation est annulée', async () => {
    const { store, element } = await createPage([REPORTED], false);

    clickButton(element, 'Archiver');

    expect(store.decide).not.toHaveBeenCalled();
  });

  it('indique quand il n’y a rien à examiner', async () => {
    const { element } = await createPage([]);

    expect(element.textContent).toContain('Aucune fiche à examiner.');
  });
});
