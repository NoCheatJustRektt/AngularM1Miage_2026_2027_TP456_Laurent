import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { provideRouter, Router } from '@angular/router';
import { type Observable, of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';

import type { Sheet, User } from '@studyshare/shared';

import { TEST_SHEET, TEST_USER } from '../../../../../testing/fixtures';
import { AuthStore } from '../../../../core/auth/auth.store';
import { NotificationService } from '../../../../core/notifications/notification.service';
import { ShareDialogComponent } from '../../components/share-dialog/share-dialog.component';
import { SheetsStore } from '../../data/sheets.store';
import { SheetDetailPage } from './sheet-detail.page';

const OTHER_USER: User = { ...TEST_USER, id: 'autre-utilisateur', username: 'tom' };

async function createPage(options: { viewer?: User; sheet?: Sheet | null; error?: string } = {}) {
  const currentSheet = signal<Sheet | null>(null);
  const store = {
    currentSheet,
    isLoadingSheet: signal(false),
    currentSheetError: signal<string | null>(null),
    loadSheet: vi.fn(() => {
      if (options.error) store.currentSheetError.set(options.error);
      else currentSheet.set(options.sheet === undefined ? TEST_SHEET : options.sheet);
    }),
    download: vi.fn(() => of(undefined)),
    changeStatus: vi.fn(() => of(TEST_SHEET)),
    delete: vi.fn(() => of(undefined)),
    report: vi.fn(() => of({ id: 'r1', sheetStatus: 'published' })),
  };
  const notifications = { success: vi.fn(), error: vi.fn() };
  // Par défaut, toute fenêtre est confirmée ; un test peut renvoyer une autre valeur.
  const dialog = { open: vi.fn(() => ({ afterClosed: (): Observable<unknown> => of(true) })) };
  await TestBed.configureTestingModule({
    imports: [SheetDetailPage],
    providers: [
      provideRouter([]),
      { provide: SheetsStore, useValue: store },
      { provide: AuthStore, useValue: { user: signal(options.viewer ?? TEST_USER) } },
      { provide: NotificationService, useValue: notifications },
      { provide: MatDialog, useValue: dialog },
    ],
  }).compileComponents();
  const fixture = TestBed.createComponent(SheetDetailPage);
  fixture.componentRef.setInput('sheetId', TEST_SHEET.id);
  await fixture.whenStable();
  return { fixture, store, notifications, dialog, element: fixture.nativeElement as HTMLElement };
}

describe('SheetDetailPage', () => {
  it('charge la fiche et affiche ses informations et ses fichiers', async () => {
    const { store, element } = await createPage();

    expect(store.loadSheet).toHaveBeenCalledWith(TEST_SHEET.id);
    expect(element.querySelector('h1')?.textContent).toBe('Jointures SQL');
    expect(element.textContent).toContain('Informatique · Master 1 · par');
    expect(element.textContent).toContain('Les différentes jointures.');
    expect(element.textContent).toContain('cours.pdf');
    expect(element.textContent).toContain('2 Ko');
  });

  it('montre au propriétaire l’état et les actions', async () => {
    const { element } = await createPage();

    expect(element.querySelector('app-status-badge')).not.toBeNull();
    expect(element.querySelector('app-status-actions')).not.toBeNull();
  });

  it('ne montre ni l’état ni les actions aux autres utilisateurs', async () => {
    const { element } = await createPage({ viewer: OTHER_USER });

    expect(element.querySelector('app-status-badge')).toBeNull();
    expect(element.querySelector('app-status-actions')).toBeNull();
  });

  it('télécharge un fichier', async () => {
    const { store, element } = await createPage({ viewer: OTHER_USER });

    Array.from(element.querySelectorAll<HTMLButtonElement>('button'))
      .find((button) => button.textContent?.includes('Télécharger'))
      ?.click();

    expect(store.download).toHaveBeenCalledWith(TEST_SHEET.id, TEST_SHEET.files[0]?.id);
  });

  it('affiche « Fiche introuvable » si elle n’existe pas ou n’est pas visible', async () => {
    const { element } = await createPage({ error: 'Fiche introuvable.' });

    expect(element.querySelector('h1')?.textContent).toBe('Fiche introuvable.');
    expect(element.textContent).toContain("vous n'avez pas le droit de la voir");
  });

  it('supprime la fiche après confirmation puis revient à « Mes fiches »', async () => {
    const { store, element } = await createPage();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);

    Array.from(element.querySelectorAll<HTMLButtonElement>('button'))
      .find((button) => button.textContent?.includes('Supprimer'))
      ?.click();

    expect(store.delete).toHaveBeenCalledWith(TEST_SHEET.id);
    expect(navigate).toHaveBeenCalledWith('/my-sheets');
  });

  it('ouvre la fenêtre de partage depuis le bouton « Partager » du propriétaire', async () => {
    const { dialog, element } = await createPage();

    Array.from(element.querySelectorAll<HTMLButtonElement>('button'))
      .find((button) => button.textContent?.includes('Partager'))
      ?.click();

    expect(dialog.open).toHaveBeenCalledWith(
      ShareDialogComponent,
      expect.objectContaining({
        data: {
          sheetId: TEST_SHEET.id,
          title: TEST_SHEET.title,
          visibility: TEST_SHEET.visibility,
        },
      }),
    );
  });

  it('ne propose pas de partager la fiche d’un autre', async () => {
    const { element } = await createPage({ viewer: OTHER_USER });

    expect(element.textContent).not.toContain('Partager');
  });

  it('propose à un autre utilisateur de signaler une fiche publiée, et envoie le signalement', async () => {
    const published = { ...TEST_SHEET, status: 'published' as const };
    const { store, dialog, notifications, element } = await createPage({
      viewer: OTHER_USER,
      sheet: published,
    });
    dialog.open.mockReturnValueOnce({ afterClosed: () => of({ reason: 'spam', comment: null }) });

    Array.from(element.querySelectorAll<HTMLButtonElement>('button'))
      .find((button) => button.textContent?.includes('Signaler'))
      ?.click();

    expect(store.report).toHaveBeenCalledWith(TEST_SHEET.id, { reason: 'spam', comment: null });
    expect(notifications.success).toHaveBeenCalledWith('Merci, votre signalement a été envoyé.');
  });

  it('ne propose pas de signaler sa propre fiche ni un brouillon', async () => {
    const own = await createPage({ sheet: { ...TEST_SHEET, status: 'published' } });
    expect(own.element.textContent).not.toContain('Signaler');
    TestBed.resetTestingModule();

    const draft = await createPage({ viewer: OTHER_USER });
    expect(draft.element.textContent).not.toContain('Signaler');
  });
});
