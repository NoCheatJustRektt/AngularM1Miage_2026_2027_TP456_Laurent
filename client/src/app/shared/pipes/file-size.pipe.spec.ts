import { describe, expect, it } from 'vitest';

import { FileSizePipe, formatFileSize } from './file-size.pipe';

describe('formatFileSize', () => {
  it.each([
    [0, '0 o'],
    [350, '350 o'],
    [2048, '2 Ko'],
    [1.5 * 1024 * 1024, '1,5 Mo'],
    [50 * 1024 * 1024, '50,0 Mo'],
  ])('%d octets → « %s »', (bytes, expected) => {
    expect(formatFileSize(bytes)).toBe(expected);
  });

  it('le pipe traite une taille absente comme 0', () => {
    expect(new FileSizePipe().transform(null)).toBe('0 o');
  });
});
