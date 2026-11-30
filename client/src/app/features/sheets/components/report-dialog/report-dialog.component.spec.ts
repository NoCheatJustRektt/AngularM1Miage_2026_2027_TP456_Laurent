import { TestBed } from '@angular/core/testing';
import type { MatDialog } from '@angular/material/dialog';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatRadioButton } from '@angular/material/radio';
import { By } from '@angular/platform-browser';
import { firstValueFrom, of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';

import { openReportDialog, ReportDialogComponent } from './report-dialog.component';

async function createDialog() {
  const dialogRef = { close: vi.fn() };
  TestBed.configureTestingModule({
    imports: [ReportDialogComponent],
    providers: [
      { provide: MAT_DIALOG_DATA, useValue: { title: 'Jointures SQL' } },
      { provide: MatDialogRef, useValue: dialogRef },
    ],
  });
  const fixture = TestBed.createComponent(ReportDialogComponent);
  await fixture.whenStable();
  return { fixture, dialogRef, element: fixture.nativeElement as HTMLElement };
}

describe('ReportDialogComponent', () => {
  it('propose les quatre motifs en français', async () => {
    const { element } = await createDialog();

    expect(
      Array.from(element.querySelectorAll('mat-radio-button')).map((radio) =>
        radio.textContent?.trim(),
      ),
    ).toEqual(['Contenu inapproprié', 'Droits d’auteur', 'Spam', 'Autre']);
  });

  it('exige un motif avant d’envoyer', async () => {
    const { fixture, dialogRef, element } = await createDialog();

    element.querySelector('form')?.dispatchEvent(new Event('submit'));
    await fixture.whenStable();

    expect(dialogRef.close).not.toHaveBeenCalled();
    expect(element.textContent).toContain('Choisissez un motif.');
  });

  it('se ferme avec le motif et le commentaire (vide → null)', async () => {
    const { fixture, dialogRef, element } = await createDialog();
    const radios = fixture.debugElement.queryAll(By.directive(MatRadioButton));
    radios[1]?.query(By.css('input')).nativeElement.click();
    const comment = element.querySelector('textarea');
    if (!comment) throw new Error('commentaire absent');
    comment.value = '  Recopié d’un manuel ';
    comment.dispatchEvent(new Event('input'));

    element.querySelector('form')?.dispatchEvent(new Event('submit'));
    await fixture.whenStable();

    expect(dialogRef.close).toHaveBeenCalledWith({
      reason: 'copyright',
      comment: 'Recopié d’un manuel',
    });
  });
});

describe('openReportDialog', () => {
  it('renvoie le signalement saisi à la fermeture', async () => {
    const dialog = {
      open: vi.fn(() => ({ afterClosed: () => of({ reason: 'spam', comment: null }) })),
    } as unknown as MatDialog;

    expect(await firstValueFrom(openReportDialog(dialog, { title: 'Jointures SQL' }))).toEqual({
      reason: 'spam',
      comment: null,
    });
  });
});
