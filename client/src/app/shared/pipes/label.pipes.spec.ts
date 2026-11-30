import { describe, expect, it } from 'vitest';

import { LevelLabelPipe, StatusLabelPipe, SubjectLabelPipe } from './label.pipes';

describe('pipes de libellés', () => {
  it('traduisent matières, niveaux et états en français', () => {
    expect(new SubjectLabelPipe().transform('computer-science')).toBe('Informatique');
    expect(new SubjectLabelPipe().transform('economics')).toBe('Économie');
    expect(new LevelLabelPipe().transform('M1')).toBe('Master 1');
    expect(new StatusLabelPipe().transform('reported')).toBe('Signalée');
  });
});
