import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Router, RouterLink } from '@angular/router';

import { AuthStore } from '../../../../core/auth/auth.store';
import { getApiError } from '../../../../shared/utils/api-errors';
import { getErrorMessage } from '../../../../shared/utils/form-errors';

/** N'accepte qu'une adresse interne au site (« /… » mais pas « //autre-site »). */
function toSafeReturnUrl(returnUrl: string | undefined): string {
  return returnUrl?.startsWith('/') && !returnUrl.startsWith('//') ? returnUrl : '/';
}

@Component({
  selector: 'app-login-page',
  imports: [
    MatButtonModule,
    MatCardModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressSpinnerModule,
    ReactiveFormsModule,
    RouterLink,
  ],
  templateUrl: './login.page.html',
  styleUrl: '../auth-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoginPage {
  private readonly authStore = inject(AuthStore);
  private readonly router = inject(Router);

  /** Page demandée avant la redirection vers la connexion (paramètre ?returnUrl=). */
  readonly returnUrl = input<string>();

  protected readonly form = inject(NonNullableFormBuilder).group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });
  protected readonly isSubmitting = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly getErrorMessage = getErrorMessage;

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.isSubmitting.set(true);
    this.errorMessage.set(null);

    this.authStore.login(this.form.getRawValue()).subscribe({
      next: () => void this.router.navigateByUrl(toSafeReturnUrl(this.returnUrl())),
      error: (error: unknown) => {
        this.isSubmitting.set(false);
        const apiError = getApiError(error);
        this.errorMessage.set(
          apiError?.code === 'INVALID_CREDENTIALS' || apiError?.code === 'TOO_MANY_REQUESTS'
            ? apiError.message
            : 'Connexion impossible pour le moment. Réessayez.',
        );
      },
    });
  }
}
