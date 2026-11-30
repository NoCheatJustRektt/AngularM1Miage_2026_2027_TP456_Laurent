import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';

import { TEST_SHEET_SUMMARY } from '../../../../testing/fixtures';
import { SheetCardComponent } from './sheet-card.component';

@Component({
  imports: [SheetCardComponent],
  template: `
    <app-sheet-card [sheet]="sheet" [showStatus]="showStatus">
      <button type="button">Action projetée</button>
    </app-sheet-card>
  `,
})
class HostComponent {
  sheet = TEST_SHEET_SUMMARY;
  showStatus = false;
}

async function createCard(showStatus: boolean) {
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  const fixture = TestBed.createComponent(HostComponent);
  fixture.componentInstance.showStatus = showStatus;
  await fixture.whenStable();
  return fixture.nativeElement as HTMLElement;
}

describe('SheetCardComponent', () => {
  it('affiche le titre (lien vers la fiche), la matière, le niveau et l’auteur', async () => {
    const element = await createCard(false);

    const title = element.querySelector<HTMLAnchorElement>('.title');
    expect(title?.textContent).toBe('Jointures SQL');
    expect(title?.getAttribute('href')).toBe(`/sheets/${TEST_SHEET_SUMMARY.id}`);
    expect(element.textContent).toContain('Informatique · Master 1 · par lea.martin');
    expect(element.textContent).toContain('1 fichier');
    expect(element.querySelector('.author')?.getAttribute('href')).toBe(
      `/users/${TEST_SHEET_SUMMARY.owner.id}`,
    );
  });

  it('affiche les mots-clés et le contenu projeté', async () => {
    const element = await createCard(false);

    expect(element.textContent).toContain('sql');
    expect(element.textContent).toContain('Action projetée');
  });

  it('n’affiche l’état que si demandé', async () => {
    expect((await createCard(false)).querySelector('app-status-badge')).toBeNull();
    TestBed.resetTestingModule();
    expect((await createCard(true)).querySelector('app-status-badge')?.textContent).toContain(
      'Brouillon',
    );
  });
});
