import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { VisibilityIconComponent } from './visibility-icon.component';

describe('VisibilityIconComponent', () => {
  it.each([
    ['private', 'lock', 'Fiche privée'],
    ['public', 'public', 'Fiche publique'],
  ])('fiche %s : icône « %s » et libellé « %s »', async (visibility, icon, label) => {
    const fixture = TestBed.createComponent(VisibilityIconComponent);
    fixture.componentRef.setInput('visibility', visibility);
    await fixture.whenStable();

    const element = (fixture.nativeElement as HTMLElement).querySelector('mat-icon');
    expect(element?.textContent?.trim()).toBe(icon);
    expect(element?.getAttribute('aria-label')).toBe(label);
  });
});
