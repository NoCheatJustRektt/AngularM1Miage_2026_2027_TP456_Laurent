import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';

import type { UserRelation } from '@studyshare/shared';

import { RelationButtonComponent } from './relation-button.component';

async function createButton(relation: UserRelation, busy = false) {
  TestBed.configureTestingModule({ imports: [RelationButtonComponent] });
  const fixture = TestBed.createComponent(RelationButtonComponent);
  fixture.componentRef.setInput('relation', relation);
  fixture.componentRef.setInput('busy', busy);
  const invite = vi.fn();
  fixture.componentInstance.invite.subscribe(invite);
  await fixture.whenStable();
  return { element: fixture.nativeElement as HTMLElement, invite };
}

describe('RelationButtonComponent', () => {
  it.each<[UserRelation, string]>([
    ['none', 'Inviter'],
    ['request_received', "Accepter l'invitation"],
  ])('relation %s : bouton « %s » qui émet la demande', async (relation, label) => {
    const { element, invite } = await createButton(relation);
    const button = element.querySelector('button');

    expect(button?.textContent).toContain(label);
    button?.click();
    expect(invite).toHaveBeenCalledTimes(1);
  });

  it.each<[UserRelation, string]>([
    ['request_sent', 'Invitation envoyée'],
    ['friend', 'Ami'],
  ])('relation %s : simple mention « %s », sans bouton', async (relation, label) => {
    const { element } = await createButton(relation);

    expect(element.querySelector('button')).toBeNull();
    expect(element.textContent).toContain(label);
  });

  it('n’affiche rien sur mon propre profil', async () => {
    const { element } = await createButton('self');

    expect(element.textContent?.trim()).toBe('');
  });

  it('désactive le bouton pendant l’envoi', async () => {
    const { element } = await createButton('none', true);

    expect(element.querySelector('button')?.disabled).toBe(true);
  });
});
