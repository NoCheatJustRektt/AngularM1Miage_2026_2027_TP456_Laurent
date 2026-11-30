import { computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialog } from '@angular/material/dialog';
import { MatSelect } from '@angular/material/select';
import { By } from '@angular/platform-browser';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';

import type { Share } from '@studyshare/shared';

import { TEST_GROUP, TEST_OTHER_USER } from '../../../../../testing/fixtures';
import { NotificationService } from '../../../../core/notifications/notification.service';
import { type ShareCandidate, SharesStore } from '../../data/shares.store';
import { ShareDialogComponent, type ShareDialogData } from './share-dialog.component';

const USER_SHARE: Share = {
  id: 's1',
  targetType: 'user',
  target: TEST_OTHER_USER,
  createdAt: '2026-11-30T10:00:00.000Z',
};
const GROUP_CANDIDATE: ShareCandidate = { targetType: 'group', id: TEST_GROUP.id, label: 'BDD M1' };

async function createDialog(
  data: ShareDialogData = { sheetId: 'sheet1', title: 'Jointures SQL', visibility: 'private' },
  confirm = true,
) {
  const shares = signal<Share[]>([USER_SHARE]);
  const store = {
    shares,
    isLoading: signal(false),
    error: signal<string | null>(null),
    candidates: computed<ShareCandidate[]>(() => [GROUP_CANDIDATE]),
    load: vi.fn(),
    share: vi.fn(() => of(USER_SHARE)),
    revoke: vi.fn(() => of(undefined)),
  };
  const notifications = { success: vi.fn(), error: vi.fn() };
  TestBed.configureTestingModule({
    imports: [ShareDialogComponent],
    providers: [
      { provide: MAT_DIALOG_DATA, useValue: data },
      { provide: NotificationService, useValue: notifications },
    ],
  });
  TestBed.overrideComponent(ShareDialogComponent, {
    // Le store et MatDialog sont remplacés au niveau du composant : MatDialogModule, qu'il
    // importe, fournirait sinon le vrai MatDialog (pour la confirmation).
    set: {
      providers: [
        { provide: SharesStore, useValue: store },
        { provide: MatDialog, useValue: { open: () => ({ afterClosed: () => of(confirm) }) } },
      ],
    },
  });
  const fixture = TestBed.createComponent(ShareDialogComponent);
  await fixture.whenStable();
  return { fixture, store, notifications, element: fixture.nativeElement as HTMLElement };
}

describe('ShareDialogComponent', () => {
  it('charge et affiche qui a accès à la fiche', async () => {
    const { store, element } = await createDialog();

    expect(store.load).toHaveBeenCalledWith('sheet1');
    expect(element.querySelector('.list')?.textContent).toContain('tom.dupont');
    expect(element.querySelector('.list')?.textContent).toContain('ami');
  });

  it('partage avec le destinataire choisi', async () => {
    const { fixture, store, notifications, element } = await createDialog();
    const select = fixture.debugElement.query(By.directive(MatSelect))
      .componentInstance as MatSelect;

    select.selectionChange.emit({ value: GROUP_CANDIDATE, source: select });
    await fixture.whenStable();
    Array.from(element.querySelectorAll<HTMLButtonElement>('button'))
      .find((button) => button.textContent?.trim() === 'Partager')
      ?.click();

    expect(store.share).toHaveBeenCalledWith('sheet1', GROUP_CANDIDATE);
    expect(notifications.success).toHaveBeenCalledWith('Fiche partagée avec BDD M1.');
  });

  it('arrête un partage après confirmation', async () => {
    const { store, notifications, element } = await createDialog();

    element
      .querySelector<HTMLButtonElement>('button[aria-label="Arrêter le partage avec tom.dupont"]')
      ?.click();

    expect(store.revoke).toHaveBeenCalledWith('sheet1', USER_SHARE);
    expect(notifications.success).toHaveBeenCalledWith('Partage avec tom.dupont arrêté.');
  });

  it('n’arrête rien si la confirmation est annulée', async () => {
    const { store, element } = await createDialog(undefined, false);

    element
      .querySelector<HTMLButtonElement>('button[aria-label="Arrêter le partage avec tom.dupont"]')
      ?.click();

    expect(store.revoke).not.toHaveBeenCalled();
  });

  it('rappelle qu’une fiche publique est déjà visible par tous', async () => {
    const { element } = await createDialog({
      sheetId: 'sheet1',
      title: 'Jointures SQL',
      visibility: 'public',
    });

    expect(element.textContent).toContain('Cette fiche est publique');
  });
});
