import { TestBed } from '@angular/core/testing';
import { MatSelect } from '@angular/material/select';
import { By } from '@angular/platform-browser';
import { describe, expect, it, vi } from 'vitest';

import type { PublicUser } from '@studyshare/shared';

import { TEST_OTHER_USER, TEST_SHEET } from '../../../../../testing/fixtures';
import { MemberPickerComponent } from './member-picker.component';

const ME = TEST_SHEET.owner;

async function createPicker(friends: PublicUser[], members: PublicUser[]) {
  TestBed.configureTestingModule({ imports: [MemberPickerComponent] });
  const fixture = TestBed.createComponent(MemberPickerComponent);
  fixture.componentRef.setInput('friends', friends);
  fixture.componentRef.setInput('members', members);
  const add = vi.fn();
  fixture.componentInstance.add.subscribe(add);
  await fixture.whenStable();
  return { fixture, add, element: fixture.nativeElement as HTMLElement };
}

describe('MemberPickerComponent', () => {
  it('ne propose que les amis qui ne sont pas déjà membres, et émet le choix', async () => {
    const other: PublicUser = { ...TEST_OTHER_USER, id: 'u3', username: 'ines' };
    const { fixture, add, element } = await createPicker(
      [TEST_OTHER_USER, other],
      [ME, TEST_OTHER_USER],
    );
    const select = fixture.debugElement.query(By.directive(MatSelect))
      .componentInstance as MatSelect;

    expect(select.options.map((option) => option.viewValue)).toEqual(['ines']);
    expect(element.querySelector('button')?.disabled).toBe(true);

    select.selectionChange.emit({ value: 'u3', source: select });
    await fixture.whenStable();
    element.querySelector('button')?.click();

    expect(add).toHaveBeenCalledWith('u3');
  });

  it('indique quand tous les amis sont déjà membres', async () => {
    const { element } = await createPicker([TEST_OTHER_USER], [ME, TEST_OTHER_USER]);

    expect(element.textContent).toContain('Tous vos amis font déjà partie du groupe.');
  });
});
