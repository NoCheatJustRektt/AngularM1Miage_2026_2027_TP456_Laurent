import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';

import type { User } from '@studyshare/shared';

import { AccountCardComponent } from './account-card.component';

const USER: User = {
  id: 'u1',
  username: 'lea.martin',
  email: 'lea@example.net',
  role: 'user',
  program: null,
  level: null,
  bio: null,
  storageUsed: 0,
  createdAt: '2026-11-04T10:00:00.000Z',
};

async function createCard(user: User) {
  await TestBed.configureTestingModule({
    imports: [AccountCardComponent],
    providers: [provideRouter([])],
  }).compileComponents();
  const fixture = TestBed.createComponent(AccountCardComponent);
  fixture.componentRef.setInput('user', user);
  await fixture.whenStable();
  const element = fixture.nativeElement as HTMLElement;
  const text = (selector: string) => element.querySelector(selector)?.textContent?.trim();
  return { element, text };
}

describe('AccountCardComponent', () => {
  it('affiche l’initiale et le nom, avec un lien vers le profil', async () => {
    const { element, text } = await createCard(USER);

    const link = element.querySelector('a');
    expect(link?.getAttribute('href')).toBe('/profile');
    expect(link?.getAttribute('aria-label')).toBe('Mon profil : lea.martin');
    expect(text('.avatar')).toBe('L');
    expect(text('.name')).toBe('lea.martin');
  });

  it('indique « Étudiant » sans formation ni niveau', async () => {
    const { text } = await createCard(USER);

    expect(text('.subtitle')).toBe('Étudiant');
  });

  it('indique la formation et le niveau quand ils sont renseignés', async () => {
    const { text } = await createCard({ ...USER, program: 'MIAGE', level: 'M1' });

    expect(text('.subtitle')).toBe('MIAGE · M1');
  });

  it('indique le rôle de modérateur en priorité', async () => {
    const { text } = await createCard({ ...USER, program: 'MIAGE', role: 'moderator' });

    expect(text('.subtitle')).toBe('Modérateur');
  });
});
