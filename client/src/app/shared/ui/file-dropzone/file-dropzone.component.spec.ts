import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { MAX_FILE_SIZE_BYTES } from '@studyshare/shared';

import { createTestFile } from '../../../../testing/fixtures';
import { FileDropzoneComponent } from './file-dropzone.component';

async function createDropzone(maxFiles = 5) {
  const fixture = TestBed.createComponent(FileDropzoneComponent);
  fixture.componentRef.setInput('maxFiles', maxFiles);
  await fixture.whenStable();
  return {
    fixture,
    component: fixture.componentInstance,
    element: fixture.nativeElement as HTMLElement,
  };
}

describe('FileDropzoneComponent', () => {
  it('ajoute les PDF, PNG et JPG à la liste', async () => {
    const { fixture, component, element } = await createDropzone();

    component.addFiles([
      createTestFile('cours.pdf'),
      createTestFile('schema.png', 'image/png'),
      createTestFile('photo.jpg', 'image/jpeg'),
    ]);
    await fixture.whenStable();

    expect(component.files().map((file) => file.name)).toEqual([
      'cours.pdf',
      'schema.png',
      'photo.jpg',
    ]);
    expect(element.querySelectorAll('.files li')).toHaveLength(3);
  });

  it('refuse un type non accepté en expliquant pourquoi', async () => {
    const { fixture, component, element } = await createDropzone();

    component.addFiles([createTestFile('notes.docx', 'application/msword')]);
    await fixture.whenStable();

    expect(component.files()).toEqual([]);
    expect(element.querySelector('[role="alert"]')?.textContent).toContain(
      'seuls les PDF, PNG et JPG sont acceptés',
    );
  });

  it('refuse un fichier trop volumineux', async () => {
    const { fixture, component, element } = await createDropzone();

    component.addFiles([createTestFile('gros.pdf', 'application/pdf', MAX_FILE_SIZE_BYTES + 1)]);
    await fixture.whenStable();

    expect(component.files()).toEqual([]);
    expect(element.textContent).toContain('dépasse 20 Mo');
  });

  it('ne dépasse pas le nombre maximum de fichiers', async () => {
    const { component } = await createDropzone(2);

    component.addFiles([createTestFile('a.pdf'), createTestFile('b.pdf'), createTestFile('c.pdf')]);

    expect(component.files()).toHaveLength(2);
  });

  it('retire un fichier de la liste', async () => {
    const { fixture, component, element } = await createDropzone();
    component.addFiles([createTestFile('a.pdf'), createTestFile('b.pdf')]);
    await fixture.whenStable();

    element.querySelector<HTMLButtonElement>('button[aria-label="Retirer a.pdf"]')?.click();

    expect(component.files().map((file) => file.name)).toEqual(['b.pdf']);
  });

  it('affiche l’avancement de l’envoi, même à 0 %', async () => {
    const { fixture, element } = await createDropzone();

    fixture.componentRef.setInput('progress', 0);
    await fixture.whenStable();
    expect(element.textContent).toContain('Envoi… 0 %');

    fixture.componentRef.setInput('progress', 60);
    await fixture.whenStable();
    expect(element.textContent).toContain('Envoi… 60 %');
  });
});
