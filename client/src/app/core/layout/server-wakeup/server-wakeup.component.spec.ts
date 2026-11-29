import { TestBed } from '@angular/core/testing';
import { type Observable, Subject } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { HealthResponse } from '@studyshare/shared';

import { HealthApi } from '../../health/health.api';
import { ServerWakeupComponent, SLOW_SERVER_DELAY_MS } from './server-wakeup.component';

describe('ServerWakeupComponent', () => {
  let health$: Subject<HealthResponse>;

  beforeEach(() => {
    vi.useFakeTimers();
    health$ = new Subject<HealthResponse>();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  async function createComponent(getHealth: () => Observable<HealthResponse>) {
    await TestBed.configureTestingModule({
      imports: [ServerWakeupComponent],
      providers: [{ provide: HealthApi, useValue: { getHealth } }],
    }).compileComponents();
    const fixture = TestBed.createComponent(ServerWakeupComponent);
    fixture.detectChanges();
    return { fixture, element: fixture.nativeElement as HTMLElement };
  }

  it('n’affiche rien si le serveur répond rapidement', async () => {
    const { fixture, element } = await createComponent(() => health$);

    health$.next({ status: 'ok', uptime: 1 });
    vi.advanceTimersByTime(SLOW_SERVER_DELAY_MS);
    fixture.detectChanges();

    expect(element.textContent).not.toContain('Réveil du serveur');
  });

  it('affiche le bandeau si le serveur tarde à répondre, puis le retire', async () => {
    const { fixture, element } = await createComponent(() => health$);

    vi.advanceTimersByTime(SLOW_SERVER_DELAY_MS);
    fixture.detectChanges();
    expect(element.textContent).toContain('Réveil du serveur…');

    health$.next({ status: 'ok', uptime: 1 });
    fixture.detectChanges();
    expect(element.textContent).not.toContain('Réveil du serveur');
  });

  it('retire aussi le bandeau si le serveur répond par une erreur', async () => {
    const { fixture, element } = await createComponent(() => health$);
    vi.advanceTimersByTime(SLOW_SERVER_DELAY_MS);

    health$.error(new Error('hors ligne'));
    fixture.detectChanges();

    expect(element.textContent).not.toContain('Réveil du serveur');
  });
});
