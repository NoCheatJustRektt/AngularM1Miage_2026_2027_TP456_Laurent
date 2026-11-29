import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

import { ServerWakeupComponent } from './core/layout/server-wakeup/server-wakeup.component';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, ServerWakeupComponent],
  template: '<app-server-wakeup /><router-outlet />',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppComponent {}
