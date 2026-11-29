import { afterEach, describe, expect, it, vi } from 'vitest';

import { triggerDownload } from './download';

describe('triggerDownload', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('ouvre le lien avec un lien caché, puis le retire de la page', () => {
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);
    let clickedHref = '';
    click.mockImplementation(function (this: HTMLAnchorElement) {
      clickedHref = this.getAttribute('href') ?? '';
    });

    triggerDownload('/api/storage/memory/fichier?signature=abc');

    expect(click).toHaveBeenCalledTimes(1);
    expect(clickedHref).toBe('/api/storage/memory/fichier?signature=abc');
    expect(document.querySelector('a[href*="signature"]')).toBeNull();
  });
});
