import { ChangeDetectionStrategy, Component, input, model, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';

import { ACCEPTED_MIME_TYPES, MAX_FILE_SIZE_BYTES, MAX_FILE_SIZE_MB } from '@studyshare/shared';

import { FileSizePipe } from '../../pipes/file-size.pipe';

/**
 * Zone de dépôt de fichiers : glisser-déposer ou bouton « Choisir des fichiers ».
 * Vérifie le type (PDF, PNG, JPG), la taille et le nombre avant tout envoi ; le serveur
 * revérifie ensuite le contenu réel. La liste choisie est liée au parent par `files`.
 */
@Component({
  selector: 'app-file-dropzone',
  imports: [FileSizePipe, MatButtonModule, MatIconModule, MatProgressBarModule],
  templateUrl: './file-dropzone.component.html',
  styleUrl: './file-dropzone.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FileDropzoneComponent {
  /** Fichiers choisis (liaison bidirectionnelle : `[(files)]`). */
  readonly files = model<File[]>([]);
  /** Nombre maximum de fichiers dans la liste. */
  readonly maxFiles = input(5);
  /** Avancement de l'envoi, de 0 à 100 ; null quand aucun envoi n'est en cours. */
  readonly progress = input<number | null>(null);
  readonly disabled = input(false);

  protected readonly accept = ACCEPTED_MIME_TYPES.join(',');
  protected readonly errors = signal<string[]>([]);
  protected readonly isDragging = signal(false);

  protected onFilesSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.addFiles(Array.from(input.files ?? []));
    input.value = '';
  }

  protected onDragOver(event: DragEvent): void {
    event.preventDefault();
    if (!this.disabled()) this.isDragging.set(true);
  }

  protected onDragLeave(): void {
    this.isDragging.set(false);
  }

  protected onDrop(event: DragEvent): void {
    event.preventDefault();
    this.isDragging.set(false);
    if (!this.disabled()) {
      this.addFiles(Array.from(event.dataTransfer?.files ?? []));
    }
  }

  protected remove(index: number): void {
    this.files.update((files) => files.filter((_, position) => position !== index));
  }

  /** Ajoute les fichiers valides à la liste et explique pourquoi les autres sont refusés. */
  addFiles(candidates: File[]): void {
    const errors: string[] = [];
    const accepted: File[] = [];
    for (const file of candidates) {
      if (!(ACCEPTED_MIME_TYPES as readonly string[]).includes(file.type)) {
        errors.push(`« ${file.name} » : seuls les PDF, PNG et JPG sont acceptés.`);
      } else if (file.size > MAX_FILE_SIZE_BYTES) {
        errors.push(`« ${file.name} » dépasse ${MAX_FILE_SIZE_MB} Mo.`);
      } else if (this.files().length + accepted.length >= this.maxFiles()) {
        errors.push(`« ${file.name} » : ${this.maxFiles()} fichiers au maximum.`);
      } else {
        accepted.push(file);
      }
    }
    this.errors.set(errors);
    if (accepted.length > 0) {
      this.files.update((files) => [...files, ...accepted]);
    }
  }
}
