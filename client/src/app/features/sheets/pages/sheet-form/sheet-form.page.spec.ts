import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';

import type { Sheet } from '@studyshare/shared';

import { createTestFile, TEST_SHEET } from '../../../../../testing/fixtures';
import { NotificationService } from '../../../../core/notifications/notification.service';
import { SheetsStore } from '../../data/sheets.store';
import { SheetFormPage } from './sheet-form.page';

async function createPage(sheetId?: string) {
  const currentSheet = signal<Sheet | null>(null);
  const store = {
    currentSheet,
    isLoadingSheet: signal(false),
    currentSheetError: signal<string | null>(null),
    loadSheet: vi.fn(() => currentSheet.set(TEST_SHEET)),
    create: vi.fn(() =>
      of({ type: 'progress' as const, percent: 100 }, { type: 'done' as const, sheet: TEST_SHEET }),
    ),
    changeStatus: vi.fn(() => of({ ...TEST_SHEET, status: 'published' as const })),
    update: vi.fn(() => of(TEST_SHEET)),
    addFiles: vi.fn(),
    removeFile: vi.fn(() => of(TEST_SHEET)),
  };
  const notifications = { success: vi.fn(), error: vi.fn() };
  await TestBed.configureTestingModule({
    imports: [SheetFormPage],
    providers: [
      provideRouter([]),
      { provide: SheetsStore, useValue: store },
      { provide: NotificationService, useValue: notifications },
    ],
  }).compileComponents();
  const fixture = TestBed.createComponent(SheetFormPage);
  if (sheetId) fixture.componentRef.setInput('sheetId', sheetId);
  await fixture.whenStable();
  const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  const page = fixture.componentInstance as unknown as {
    form: SheetFormPage['form' & keyof SheetFormPage];
  };
  return {
    fixture,
    store,
    notifications,
    navigate,
    page,
    element: fixture.nativeElement as HTMLElement,
  };
}

/** Remplit les champs obligatoires sans passer par les listes déroulantes de Material. */
function fillForm(fixture: { componentInstance: SheetFormPage }): void {
  const form = (fixture.componentInstance as unknown as { form: { patchValue(v: object): void } })
    .form;
  form.patchValue({ title: 'Jointures SQL', subject: 'computer-science', level: 'M1' });
}

function chooseFiles(fixture: { componentInstance: SheetFormPage }, files: File[]): void {
  (fixture.componentInstance as unknown as { files: { set(f: File[]): void } }).files.set(files);
}

function clickButton(element: HTMLElement, label: string): void {
  Array.from(element.querySelectorAll<HTMLButtonElement>('button'))
    .find((button) => button.textContent?.trim() === label)
    ?.click();
}

describe('SheetFormPage (création)', () => {
  it('exige au moins un fichier', async () => {
    const { fixture, store, element } = await createPage();
    fillForm(fixture);

    clickButton(element, 'Enregistrer en brouillon');
    await fixture.whenStable();

    expect(store.create).not.toHaveBeenCalled();
    expect(element.textContent).toContain('Ajoutez au moins un fichier.');
  });

  it('exige le titre, la matière et le niveau', async () => {
    const { fixture, store, element } = await createPage();
    chooseFiles(fixture, [createTestFile()]);

    clickButton(element, 'Enregistrer en brouillon');
    await fixture.whenStable();

    expect(store.create).not.toHaveBeenCalled();
    expect(element.textContent).toContain('Ce champ est obligatoire.');
  });

  it('enregistre un brouillon puis ouvre la fiche', async () => {
    const { fixture, store, navigate, notifications, element } = await createPage();
    fillForm(fixture);
    chooseFiles(fixture, [createTestFile()]);

    clickButton(element, 'Enregistrer en brouillon');
    await fixture.whenStable();

    expect(store.create).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Jointures SQL', visibility: 'private', tags: [] }),
      [expect.any(File)],
    );
    expect(store.changeStatus).not.toHaveBeenCalled();
    expect(notifications.success).toHaveBeenCalledWith('Brouillon enregistré.');
    expect(navigate).toHaveBeenCalledWith(['/sheets', TEST_SHEET.id]);
  });

  it('« Publier » crée la fiche puis la publie', async () => {
    const { fixture, store, notifications, element } = await createPage();
    fillForm(fixture);
    chooseFiles(fixture, [createTestFile()]);

    clickButton(element, 'Publier');
    await fixture.whenStable();

    expect(store.changeStatus).toHaveBeenCalledWith(TEST_SHEET.id, 'published');
    expect(notifications.success).toHaveBeenCalledWith('Fiche publiée.');
  });

  it('affiche l’erreur du serveur (quota dépassé…)', async () => {
    const { fixture, store, element } = await createPage();
    store.create.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 403,
            error: {
              error: { code: 'QUOTA_EXCEEDED', message: 'Espace de stockage insuffisant.' },
            },
          }),
      ),
    );
    fillForm(fixture);
    chooseFiles(fixture, [createTestFile()]);

    clickButton(element, 'Enregistrer en brouillon');
    await fixture.whenStable();

    expect(element.querySelector('[role="alert"]')?.textContent).toContain(
      'Espace de stockage insuffisant.',
    );
  });
});

describe('SheetFormPage (modification)', () => {
  it('charge la fiche et préremplit le formulaire', async () => {
    const { store, element } = await createPage(TEST_SHEET.id);

    expect(store.loadSheet).toHaveBeenCalledWith(TEST_SHEET.id);
    expect(element.querySelector<HTMLInputElement>('input[formcontrolname="title"]')?.value).toBe(
      'Jointures SQL',
    );
    expect(element.textContent).toContain('cours.pdf');
  });

  it('enregistre les modifications puis ouvre la fiche', async () => {
    const { fixture, store, navigate, element } = await createPage(TEST_SHEET.id);

    clickButton(element, 'Enregistrer');
    await fixture.whenStable();

    expect(store.update).toHaveBeenCalledWith(
      TEST_SHEET.id,
      expect.objectContaining({ title: 'Jointures SQL', tags: ['sql', 'jointures'] }),
    );
    expect(navigate).toHaveBeenCalledWith(['/sheets', TEST_SHEET.id]);
  });

  it('empêche de retirer le dernier fichier', async () => {
    const { element } = await createPage(TEST_SHEET.id);

    const removeButton = element.querySelector<HTMLButtonElement>(
      'button[aria-label="Retirer cours.pdf"]',
    );
    expect(removeButton?.disabled).toBe(true);
  });
});
