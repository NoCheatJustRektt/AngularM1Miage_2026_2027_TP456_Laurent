import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import {
  MAT_DIALOG_DATA,
  type MatDialog,
  MatDialogModule,
  MatDialogRef,
} from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import type { Observable } from 'rxjs';

import {
  type CreateGroupRequest,
  GROUP_DESCRIPTION_MAX_LENGTH,
  GROUP_NAME_MAX_LENGTH,
  GROUP_NAME_MIN_LENGTH,
} from '@studyshare/shared';

import { getErrorMessage } from '../../../../shared/utils/form-errors';

export interface GroupFormDialogData {
  title: string;
  submitLabel: string;
  /** Valeurs de départ, en modification. */
  initial?: CreateGroupRequest;
}

/** Fenêtre de création ou de modification d'un groupe ; se ferme avec les valeurs saisies. */
@Component({
  selector: 'app-group-form-dialog',
  imports: [
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    ReactiveFormsModule,
  ],
  template: `
    <h2 mat-dialog-title>{{ data.title }}</h2>
    <form [formGroup]="form" (ngSubmit)="submit()">
      <mat-dialog-content class="fields">
        <mat-form-field appearance="outline">
          <mat-label>Nom du groupe</mat-label>
          <input matInput formControlName="name" [maxlength]="nameMaxLength" cdkFocusInitial />
          @if (form.controls.name.invalid && form.controls.name.touched) {
            <mat-error>{{ errorOf('name') }}</mat-error>
          }
        </mat-form-field>
        <mat-form-field appearance="outline">
          <mat-label>Description (facultative)</mat-label>
          <textarea
            matInput
            formControlName="description"
            rows="3"
            [maxlength]="descriptionMaxLength"
          ></textarea>
          <mat-hint align="end">
            {{ form.controls.description.value.length }} / {{ descriptionMaxLength }}
          </mat-hint>
        </mat-form-field>
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>Annuler</button>
        <button mat-flat-button type="submit">{{ data.submitLabel }}</button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    .fields {
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding-top: 8px;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GroupFormDialogComponent {
  protected readonly data = inject<GroupFormDialogData>(MAT_DIALOG_DATA);
  private readonly dialogRef =
    inject<MatDialogRef<GroupFormDialogComponent, CreateGroupRequest>>(MatDialogRef);

  protected readonly nameMaxLength = GROUP_NAME_MAX_LENGTH;
  protected readonly descriptionMaxLength = GROUP_DESCRIPTION_MAX_LENGTH;

  protected readonly form = inject(NonNullableFormBuilder).group({
    name: [
      this.data.initial?.name ?? '',
      [
        Validators.required,
        Validators.minLength(GROUP_NAME_MIN_LENGTH),
        Validators.maxLength(GROUP_NAME_MAX_LENGTH),
      ],
    ],
    description: [
      this.data.initial?.description ?? '',
      Validators.maxLength(GROUP_DESCRIPTION_MAX_LENGTH),
    ],
  });

  protected errorOf(field: 'name'): string {
    return getErrorMessage(this.form.controls[field].errors);
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { name, description } = this.form.getRawValue();
    this.dialogRef.close({ name: name.trim(), description: description.trim() || null });
  }
}

/** Ouvre la fenêtre ; émet les valeurs saisies, ou undefined si l'utilisateur annule. */
export function openGroupFormDialog(
  dialog: MatDialog,
  data: GroupFormDialogData,
): Observable<CreateGroupRequest | undefined> {
  return dialog
    .open<GroupFormDialogComponent, GroupFormDialogData, CreateGroupRequest>(
      GroupFormDialogComponent,
      { data, width: '480px' },
    )
    .afterClosed();
}
