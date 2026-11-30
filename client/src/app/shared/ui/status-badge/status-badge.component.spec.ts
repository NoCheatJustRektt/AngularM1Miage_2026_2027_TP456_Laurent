import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import type { SheetStatus } from '@studyshare/shared';

import { StatusBadgeComponent } from './status-badge.component';

describe('StatusBadgeComponent', () => {
  it.each<[SheetStatus, string]>([
    ['draft', 'Brouillon'],
    ['published', 'Publiée'],
    ['reported', 'Signalée'],
    ['archived', 'Archivée'],
  ])('affiche « %s » avec sa couleur', async (status, label) => {
    const fixture = TestBed.createComponent(StatusBadgeComponent);
    fixture.componentRef.setInput('status', status);
    await fixture.whenStable();

    const badge = (fixture.nativeElement as HTMLElement).querySelector('.badge');
    expect(badge?.textContent).toBe(label);
    expect(badge?.getAttribute('data-status')).toBe(status);
  });
});
