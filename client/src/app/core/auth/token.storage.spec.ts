import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { TokenStorage } from './token.storage';

describe('TokenStorage', () => {
  let storage: TokenStorage;

  beforeEach(() => {
    localStorage.clear();
    storage = TestBed.inject(TokenStorage);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renvoie null quand aucun jeton n’est enregistré', () => {
    expect(storage.get()).toBeNull();
  });

  it('enregistre puis relit le jeton', () => {
    storage.set('abc');

    expect(storage.get()).toBe('abc');
  });

  it('efface le jeton', () => {
    storage.set('abc');

    storage.clear();

    expect(storage.get()).toBeNull();
  });

  it('ne plante pas si le stockage du navigateur est indisponible', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('stockage bloqué');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('stockage bloqué');
    });

    expect(() => storage.set('abc')).not.toThrow();
    expect(storage.get()).toBeNull();
  });
});
