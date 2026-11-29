import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';

import type { SheetStatus } from '@studyshare/shared';

import { StatusActionsComponent } from './status-actions.component';

async function createActions(status: SheetStatus, archivedByModerator = false) {
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  const fixture = TestBed.createComponent(StatusActionsComponent);
  fixture.componentRef.setInput('sheet', { id: 's1', status, archivedByModerator });
  await fixture.whenStable();
  const element = fixture.nativeElement as HTMLElement;
  const labels = Array.from(element.querySelectorAll('button, a')).map((node) =>
    node.textContent?.replace(/edit|delete/g, '').trim(),
  );
  return { fixture, element, labels };
}

describe('StatusActionsComponent', () => {
  it.each<[SheetStatus, string[]]>([
    ['draft', ['Publier', 'Modifier', 'Supprimer']],
    ['published', ['Dépublier', 'Archiver', 'Modifier', 'Supprimer']],
    ['archived', ['Republier', 'Modifier', 'Supprimer']],
    ['reported', ['Supprimer']],
  ])('propose les actions d’une fiche %s', async (status, expected) => {
    const { labels } = await createActions(status);

    expect(labels).toEqual(expected);
  });

  it('explique qu’une fiche signalée est en cours de vérification', async () => {
    const { element } = await createActions('reported');

    expect(element.textContent).toContain('En cours de vérification par un modérateur');
  });

  it('ne propose pas de republier une fiche archivée par un modérateur', async () => {
    const { labels, element } = await createActions('archived', true);

    expect(labels).not.toContain('Republier');
    expect(element.textContent).toContain('Archivée par un modérateur');
  });

  it('émet le nouvel état et la demande de suppression', async () => {
    const { fixture, element } = await createActions('published');
    const statusChange = vi.fn();
    const deleteRequest = vi.fn();
    fixture.componentInstance.statusChange.subscribe(statusChange);
    fixture.componentInstance.deleteRequest.subscribe(deleteRequest);

    const buttons = Array.from(element.querySelectorAll('button'));
    buttons.find((button) => button.textContent?.includes('Archiver'))?.click();
    buttons.find((button) => button.textContent?.includes('Supprimer'))?.click();

    expect(statusChange).toHaveBeenCalledWith('archived');
    expect(deleteRequest).toHaveBeenCalled();
  });

  it('pointe « Modifier » vers la page de modification', async () => {
    const { element } = await createActions('draft');

    expect(element.querySelector('a')?.getAttribute('href')).toBe('/sheets/s1/edit');
  });
});
