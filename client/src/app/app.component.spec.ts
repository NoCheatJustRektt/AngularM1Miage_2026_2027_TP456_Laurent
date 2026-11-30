import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NEVER } from 'rxjs';
import { describe, expect, it } from 'vitest';

import { AppComponent } from './app.component';
import { HealthApi } from './core/health/health.api';

describe('AppComponent', () => {
  it('affiche le bandeau de réveil du serveur et la page courante', async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [provideRouter([]), { provide: HealthApi, useValue: { getHealth: () => NEVER } }],
    }).compileComponents();

    const fixture = TestBed.createComponent(AppComponent);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelector('app-server-wakeup')).not.toBeNull();
    expect(element.querySelector('router-outlet')).not.toBeNull();
  });
});
