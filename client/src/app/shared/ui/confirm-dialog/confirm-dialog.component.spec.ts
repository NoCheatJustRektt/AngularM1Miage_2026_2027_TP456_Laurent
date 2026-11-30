import { TestBed } from '@angular/core/testing';
import type { MatDialog } from '@angular/material/dialog';
import { MAT_DIALOG_DATA } from '@angular/material/dialog';
import { firstValueFrom, of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';

import { ConfirmDialogComponent, openConfirmDialog } from './confirm-dialog.component';

const DATA = {
  title: 'Supprimer la fiche ?',
  message: 'Action définitive.',
  confirmLabel: 'Supprimer',
};

describe('ConfirmDialogComponent', () => {
  it('affiche le titre, le message et les deux boutons', async () => {
    TestBed.configureTestingModule({ providers: [{ provide: MAT_DIALOG_DATA, useValue: DATA }] });
    const fixture = TestBed.createComponent(ConfirmDialogComponent);
    await fixture.whenStable();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.textContent).toContain('Supprimer la fiche ?');
    expect(element.textContent).toContain('Action définitive.');
    expect(
      Array.from(element.querySelectorAll('button')).map((b) => b.textContent?.trim()),
    ).toEqual(['Annuler', 'Supprimer']);
  });
});

describe('openConfirmDialog', () => {
  function fakeDialog(result: unknown) {
    return { open: vi.fn(() => ({ afterClosed: () => of(result) })) } as unknown as MatDialog;
  }

  it('émet true quand l’utilisateur confirme', async () => {
    expect(await firstValueFrom(openConfirmDialog(fakeDialog(true), DATA))).toBe(true);
  });

  it('émet false quand l’utilisateur annule ou ferme la fenêtre', async () => {
    expect(await firstValueFrom(openConfirmDialog(fakeDialog(false), DATA))).toBe(false);
    expect(await firstValueFrom(openConfirmDialog(fakeDialog(undefined), DATA))).toBe(false);
  });
});
