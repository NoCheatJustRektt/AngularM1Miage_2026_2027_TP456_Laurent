import { TestBed } from '@angular/core/testing';
import type { MatDialog } from '@angular/material/dialog';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { firstValueFrom, of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';

import {
  GroupFormDialogComponent,
  type GroupFormDialogData,
  openGroupFormDialog,
} from './group-form-dialog.component';

async function createDialog(data: GroupFormDialogData) {
  const dialogRef = { close: vi.fn() };
  TestBed.configureTestingModule({
    imports: [GroupFormDialogComponent],
    providers: [
      { provide: MAT_DIALOG_DATA, useValue: data },
      { provide: MatDialogRef, useValue: dialogRef },
    ],
  });
  const fixture = TestBed.createComponent(GroupFormDialogComponent);
  await fixture.whenStable();
  return { fixture, dialogRef, element: fixture.nativeElement as HTMLElement };
}

function type(element: HTMLElement, selector: string, value: string): void {
  const field = element.querySelector<HTMLInputElement | HTMLTextAreaElement>(selector);
  if (!field) throw new Error(`${selector} absent`);
  field.value = value;
  field.dispatchEvent(new Event('input'));
}

describe('GroupFormDialogComponent', () => {
  it('se ferme avec le nom et la description saisis (vide → null)', async () => {
    const { fixture, dialogRef, element } = await createDialog({
      title: 'Créer',
      submitLabel: 'Créer',
    });

    type(element, 'input', '  BDD M1 ');
    element.querySelector('form')?.dispatchEvent(new Event('submit'));
    await fixture.whenStable();

    expect(dialogRef.close).toHaveBeenCalledWith({ name: 'BDD M1', description: null });
  });

  it('refuse un nom trop court et affiche l’erreur', async () => {
    const { fixture, dialogRef, element } = await createDialog({
      title: 'Créer',
      submitLabel: 'Créer',
    });

    type(element, 'input', 'ab');
    element.querySelector('form')?.dispatchEvent(new Event('submit'));
    await fixture.whenStable();

    expect(dialogRef.close).not.toHaveBeenCalled();
    expect(element.querySelector('mat-error')).not.toBeNull();
  });

  it('préremplit le formulaire en modification', async () => {
    const { element } = await createDialog({
      title: 'Modifier',
      submitLabel: 'Enregistrer',
      initial: { name: 'BDD M1', description: 'Jeudi' },
    });

    expect(element.querySelector('input')?.value).toBe('BDD M1');
    expect(element.querySelector('textarea')?.value).toBe('Jeudi');
  });
});

describe('openGroupFormDialog', () => {
  it('renvoie les valeurs saisies à la fermeture', async () => {
    const dialog = {
      open: vi.fn(() => ({ afterClosed: () => of({ name: 'BDD M1', description: null }) })),
    } as unknown as MatDialog;

    expect(
      await firstValueFrom(openGroupFormDialog(dialog, { title: 'Créer', submitLabel: 'Créer' })),
    ).toEqual({ name: 'BDD M1', description: null });
  });
});
