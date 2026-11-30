import { Pipe, type PipeTransform } from '@angular/core';

import type { Level, SheetStatus, Subject } from '@studyshare/shared';

import { LEVEL_LABELS, STATUS_LABELS, SUBJECT_LABELS } from '../utils/labels';

/** computer-science → « Informatique » */
@Pipe({ name: 'subjectLabel' })
export class SubjectLabelPipe implements PipeTransform {
  transform(subject: Subject): string {
    return SUBJECT_LABELS[subject];
  }
}

/** M1 → « Master 1 » */
@Pipe({ name: 'levelLabel' })
export class LevelLabelPipe implements PipeTransform {
  transform(level: Level): string {
    return LEVEL_LABELS[level];
  }
}

/** published → « Publiée » */
@Pipe({ name: 'statusLabel' })
export class StatusLabelPipe implements PipeTransform {
  transform(status: SheetStatus): string {
    return STATUS_LABELS[status];
  }
}
