import { TestBed } from '@angular/core/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { NotificationService } from './notification.service';

describe('NotificationService', () => {
  const snackBar = { open: vi.fn() };

  beforeEach(() => {
    snackBar.open.mockReset();
    TestBed.configureTestingModule({ providers: [{ provide: MatSnackBar, useValue: snackBar }] });
  });

  it('affiche un message de réussite quelques secondes', () => {
    TestBed.inject(NotificationService).success('Profil enregistré.');

    expect(snackBar.open).toHaveBeenCalledWith('Profil enregistré.', 'OK', { duration: 4000 });
  });

  it('affiche une erreur plus longtemps et l’annonce immédiatement aux lecteurs d’écran', () => {
    TestBed.inject(NotificationService).error('Oups.');

    expect(snackBar.open).toHaveBeenCalledWith('Oups.', 'Fermer', {
      duration: 6000,
      politeness: 'assertive',
    });
  });
});
