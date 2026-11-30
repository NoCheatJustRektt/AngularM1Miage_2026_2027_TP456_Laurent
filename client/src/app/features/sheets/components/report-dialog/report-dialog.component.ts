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
import { MatRadioModule } from '@angular/material/radio';
import type { Observable } from 'rxjs';

import {
  type CreateReportRequest,
  REPORT_COMMENT_MAX_LENGTH,
  REPORT_REASONS,
  type ReportReason,
} from '@studyshare/shared';

import { REPORT_REASON_LABELS } from '../../../../shared/utils/labels';

export interface ReportDialogData {
  title: string;
}

/** Fenêtre de signalement d'une fiche : motif et commentaire ; se ferme avec le signalement. */
@Component({
  selector: 'app-report-dialog',
  imports: [
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatRadioModule,
    ReactiveFormsModule,
  ],
  template: `
    <h2 mat-dialog-title>Signaler « {{ data.title }} »</h2>
    <form [formGroup]="form" (ngSubmit)="submit()">
      <mat-dialog-content class="fields">
        <p class="hint">Un modérateur examine la fiche quand elle reçoit plusieurs signalements.</p>
        <mat-radio-group formControlName="reason" class="reasons" aria-label="Motif du signalement">
          @for (reason of reasons; track reason.value) {
            <mat-radio-button [value]="reason.value">{{ reason.label }}</mat-radio-button>
          }
        </mat-radio-group>
        @if (form.controls.reason.invalid && form.controls.reason.touched) {
          <p class="error" role="alert">Choisissez un motif.</p>
        }
        <mat-form-field appearance="outline">
          <mat-label>Commentaire (facultatif)</mat-label>
          <textarea
            matInput
            formControlName="comment"
            rows="3"
            [maxlength]="commentMaxLength"
          ></textarea>
          <mat-hint align="end"
            >{{ form.controls.comment.value.length }} / {{ commentMaxLength }}</mat-hint
          >
        </mat-form-field>
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>Annuler</button>
        <button mat-flat-button type="submit">Signaler</button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    .fields {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .hint {
      margin: 0;
      color: var(--mat-sys-on-surface-variant);
    }
    .reasons {
      display: flex;
      flex-direction: column;
    }
    .error {
      margin: 0;
      color: var(--mat-sys-error);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReportDialogComponent {
  protected readonly data = inject<ReportDialogData>(MAT_DIALOG_DATA);
  private readonly dialogRef =
    inject<MatDialogRef<ReportDialogComponent, CreateReportRequest>>(MatDialogRef);

  protected readonly commentMaxLength = REPORT_COMMENT_MAX_LENGTH;
  protected readonly reasons = REPORT_REASONS.map((value) => ({
    value,
    label: REPORT_REASON_LABELS[value],
  }));

  protected readonly form = inject(NonNullableFormBuilder).group({
    reason: ['' as ReportReason | '', Validators.required],
    comment: ['', Validators.maxLength(REPORT_COMMENT_MAX_LENGTH)],
  });

  protected submit(): void {
    const { reason, comment } = this.form.getRawValue();
    if (this.form.invalid || !reason) {
      this.form.markAllAsTouched();
      return;
    }
    this.dialogRef.close({ reason, comment: comment.trim() || null });
  }
}

/** Ouvre la fenêtre ; émet le signalement, ou undefined si l'utilisateur annule. */
export function openReportDialog(
  dialog: MatDialog,
  data: ReportDialogData,
): Observable<CreateReportRequest | undefined> {
  return dialog
    .open<ReportDialogComponent, ReportDialogData, CreateReportRequest>(ReportDialogComponent, {
      data,
      width: '480px',
    })
    .afterClosed();
}
