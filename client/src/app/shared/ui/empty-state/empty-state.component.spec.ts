import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { EmptyStateComponent } from './empty-state.component';

describe('EmptyStateComponent', () => {
  it('affiche le message et l’icône demandés', async () => {
    const fixture = TestBed.createComponent(EmptyStateComponent);
    fixture.componentRef.setInput('message', "Vous n'avez aucun brouillon.");
    fixture.componentRef.setInput('icon', 'description');
    await fixture.whenStable();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('.message')?.textContent).toBe("Vous n'avez aucun brouillon.");
    expect(element.querySelector('mat-icon')?.textContent).toBe('description');
  });
});
