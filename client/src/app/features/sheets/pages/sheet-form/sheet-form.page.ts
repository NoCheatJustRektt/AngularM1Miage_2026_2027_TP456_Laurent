import { COMMA, ENTER } from '@angular/cdk/keycodes';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { type MatChipInputEvent, MatChipsModule } from '@angular/material/chips';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatRadioModule } from '@angular/material/radio';
import { MatSelectModule } from '@angular/material/select';
import { Router, RouterLink } from '@angular/router';
import { filter, last, map, type Observable, of, switchMap, tap } from 'rxjs';

import {
  type Level,
  LEVELS,
  MAX_FILES_PER_SHEET,
  MAX_TAGS_PER_SHEET,
  SHEET_DESCRIPTION_MAX_LENGTH,
  SHEET_TITLE_MAX_LENGTH,
  SHEET_TITLE_MIN_LENGTH,
  type SheetMetadata,
  type SheetVisibility,
  type Subject,
  SUBJECTS,
  TAG_MAX_LENGTH,
  TAG_MIN_LENGTH,
} from '@studyshare/shared';

import { NotificationService } from '../../../../core/notifications/notification.service';
import { FileSizePipe } from '../../../../shared/pipes/file-size.pipe';
import { FileDropzoneComponent } from '../../../../shared/ui/file-dropzone/file-dropzone.component';
import { getApiErrorMessage } from '../../../../shared/utils/api-errors';
import { getErrorMessage } from '../../../../shared/utils/form-errors';
import { LEVEL_LABELS, SUBJECT_LABELS } from '../../../../shared/utils/labels';
import type { UploadEvent } from '../../data/sheets.api';
import { SheetsStore } from '../../data/sheets.store';

/**
 * Création (/sheets/new) et modification (/sheets/:sheetId/edit) d'une fiche.
 * En création, les fichiers sont envoyés avec la fiche ; en modification, ils sont
 * ajoutés ou retirés un par un.
 */
@Component({
  selector: 'app-sheet-form-page',
  imports: [
    FileDropzoneComponent,
    FileSizePipe,
    MatButtonModule,
    MatCardModule,
    MatChipsModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressSpinnerModule,
    MatRadioModule,
    MatSelectModule,
    ReactiveFormsModule,
    RouterLink,
  ],
  templateUrl: './sheet-form.page.html',
  styleUrl: './sheet-form.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SheetFormPage {
  protected readonly store = inject(SheetsStore);
  private readonly router = inject(Router);
  private readonly notifications = inject(NotificationService);

  /** Identifiant de la fiche à modifier (paramètre de route) ; absent en création. */
  readonly sheetId = input<string>();

  protected readonly isEditMode = computed(() => this.sheetId() !== undefined);
  protected readonly sheet = computed(() => (this.isEditMode() ? this.store.currentSheet() : null));
  protected readonly isLocked = computed(() => this.sheet()?.status === 'reported');

  protected readonly subjectOptions = SUBJECTS.map((value) => ({
    value,
    label: SUBJECT_LABELS[value],
  }));
  protected readonly levelOptions = LEVELS.map((value) => ({ value, label: LEVEL_LABELS[value] }));
  protected readonly separatorKeys = [ENTER, COMMA] as const;
  protected readonly maxFiles = MAX_FILES_PER_SHEET;
  protected readonly descriptionMaxLength = SHEET_DESCRIPTION_MAX_LENGTH;
  protected readonly getErrorMessage = getErrorMessage;

  protected readonly form = inject(NonNullableFormBuilder).group({
    title: [
      '',
      [
        Validators.required,
        Validators.minLength(SHEET_TITLE_MIN_LENGTH),
        Validators.maxLength(SHEET_TITLE_MAX_LENGTH),
      ],
    ],
    description: ['', Validators.maxLength(SHEET_DESCRIPTION_MAX_LENGTH)],
    subject: [null as Subject | null, Validators.required],
    level: [null as Level | null, Validators.required],
    visibility: ['private' as SheetVisibility],
  });
  protected readonly tags = signal<string[]>([]);
  protected readonly tagError = signal<string | null>(null);

  protected readonly files = signal<File[]>([]);
  protected readonly filesError = signal<string | null>(null);
  protected readonly uploadProgress = signal<number | null>(null);
  protected readonly isSaving = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  constructor() {
    // En modification : charger la fiche, puis remplir le formulaire une seule fois.
    effect(() => {
      const sheetId = this.sheetId();
      if (sheetId) untracked(() => this.store.loadSheet(sheetId));
    });
    let filledForSheetId: string | null = null;
    effect(() => {
      const sheet = this.sheet();
      if (!sheet || sheet.id !== this.sheetId() || filledForSheetId === sheet.id) return;
      filledForSheetId = sheet.id;
      untracked(() => {
        this.form.setValue({
          title: sheet.title,
          description: sheet.description ?? '',
          subject: sheet.subject,
          level: sheet.level,
          visibility: sheet.visibility,
        });
        this.tags.set([...sheet.tags]);
        if (this.isLocked()) this.form.disable();
      });
    });
  }

  protected addTag(event: MatChipInputEvent): void {
    const tag = event.value.trim().toLowerCase();
    event.chipInput.clear();
    if (!tag) return;
    if (tag.length < TAG_MIN_LENGTH || tag.length > TAG_MAX_LENGTH) {
      this.tagError.set(`Un mot-clé fait entre ${TAG_MIN_LENGTH} et ${TAG_MAX_LENGTH} caractères.`);
      return;
    }
    if (this.tags().length >= MAX_TAGS_PER_SHEET) {
      this.tagError.set(`${MAX_TAGS_PER_SHEET} mots-clés au maximum.`);
      return;
    }
    this.tagError.set(null);
    this.tags.update((tags) => (tags.includes(tag) ? tags : [...tags, tag]));
  }

  protected removeTag(tag: string): void {
    this.tags.update((tags) => tags.filter((existing) => existing !== tag));
  }

  /** Création : enregistre la fiche en brouillon, et la publie si demandé. */
  protected create(publish: boolean): void {
    this.filesError.set(this.files().length === 0 ? 'Ajoutez au moins un fichier.' : null);
    if (this.form.invalid || this.files().length === 0) {
      this.form.markAllAsTouched();
      return;
    }
    this.startSaving();
    this.store
      .create(this.metadata(), this.files())
      .pipe(
        this.trackUpload(),
        switchMap((sheet) =>
          publish ? this.store.changeStatus(sheet.id, 'published') : of(sheet),
        ),
      )
      .subscribe({
        next: (sheet) => {
          this.notifications.success(publish ? 'Fiche publiée.' : 'Brouillon enregistré.');
          void this.router.navigate(['/sheets', sheet.id]);
        },
        error: (error: unknown) => this.fail(error, "La fiche n'a pas pu être enregistrée."),
      });
  }

  /** Modification : enregistre les informations de la fiche. */
  protected save(): void {
    const sheetId = this.sheetId();
    if (!sheetId || this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.startSaving();
    this.store.update(sheetId, this.metadata()).subscribe({
      next: () => {
        this.notifications.success('Fiche enregistrée.');
        void this.router.navigate(['/sheets', sheetId]);
      },
      error: (error: unknown) => this.fail(error, "La fiche n'a pas pu être enregistrée."),
    });
  }

  /** Modification : envoie les fichiers choisis dans la zone de dépôt. */
  protected addFiles(): void {
    const sheetId = this.sheetId();
    if (!sheetId || this.files().length === 0) return;
    this.startSaving();
    this.store
      .addFiles(sheetId, this.files())
      .pipe(this.trackUpload())
      .subscribe({
        next: () => {
          this.isSaving.set(false);
          this.files.set([]);
          this.notifications.success('Fichiers ajoutés.');
        },
        error: (error: unknown) => this.fail(error, "Les fichiers n'ont pas pu être ajoutés."),
      });
  }

  protected removeFile(fileId: string): void {
    const sheetId = this.sheetId();
    if (!sheetId) return;
    this.store.removeFile(sheetId, fileId).subscribe({
      next: () => this.notifications.success('Fichier retiré.'),
      error: (error: unknown) =>
        this.notifications.error(getApiErrorMessage(error, "Le fichier n'a pas pu être retiré.")),
    });
  }

  private metadata(): SheetMetadata {
    const { title, description, subject, level, visibility } = this.form.getRawValue();
    return {
      title,
      description: description.trim() === '' ? null : description,
      subject: subject as Subject,
      level: level as Level,
      visibility,
      tags: this.tags(),
    };
  }

  /** Met à jour la barre de progression et ne laisse passer que la fiche finale. */
  private trackUpload() {
    return (events: Observable<UploadEvent>) =>
      events.pipe(
        tap((event) => {
          if (event.type === 'progress') this.uploadProgress.set(event.percent);
        }),
        filter((event): event is Extract<UploadEvent, { type: 'done' }> => event.type === 'done'),
        last(),
        tap(() => this.uploadProgress.set(null)),
        map((event) => event.sheet),
      );
  }

  private startSaving(): void {
    this.isSaving.set(true);
    this.errorMessage.set(null);
  }

  private fail(error: unknown, fallback: string): void {
    this.isSaving.set(false);
    this.uploadProgress.set(null);
    this.errorMessage.set(getApiErrorMessage(error, fallback));
  }
}
