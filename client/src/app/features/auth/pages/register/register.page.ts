import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Router, RouterLink } from '@angular/router';

import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  USERNAME_MAX_LENGTH,
  USERNAME_MIN_LENGTH,
} from '@studyshare/shared';

import { AuthStore } from '../../../../core/auth/auth.store';
import { getApiError } from '../../../../shared/utils/api-errors';
import {
  getErrorMessage,
  matchesValidator,
  passwordStrengthValidator,
  usernameFormatValidator,
} from '../../../../shared/utils/form-errors';

// Erreurs du serveur rattachées à un champ du formulaire.
const FIELD_ERROR_CODES: Record<string, 'username' | 'email'> = {
  USERNAME_TAKEN: 'username',
  EMAIL_TAKEN: 'email',
};

@Component({
  selector: 'app-register-page',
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
  templateUrl: './register.page.html',
  styleUrl: '../auth-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RegisterPage {
  private readonly authStore = inject(AuthStore);
  private readonly router = inject(Router);

  protected readonly usernameHint = `${USERNAME_MIN_LENGTH} à ${USERNAME_MAX_LENGTH} caractères : lettres, chiffres, « . », « _ » ou « - »`;
  protected readonly passwordHint = `Au moins ${PASSWORD_MIN_LENGTH} caractères, dont une lettre et un chiffre`;

  protected readonly form = inject(NonNullableFormBuilder).group({
    username: [
      '',
      [
        Validators.required,
        Validators.minLength(USERNAME_MIN_LENGTH),
        Validators.maxLength(USERNAME_MAX_LENGTH),
        usernameFormatValidator,
      ],
    ],
    email: ['', [Validators.required, Validators.email]],
    password: [
      '',
      [
        Validators.required,
        Validators.minLength(PASSWORD_MIN_LENGTH),
        Validators.maxLength(PASSWORD_MAX_LENGTH),
        passwordStrengthValidator,
      ],
    ],
    passwordConfirmation: ['', [Validators.required, matchesValidator('password')]],
  });
  protected readonly isSubmitting = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly getErrorMessage = getErrorMessage;

  constructor() {
    // Changer le mot de passe doit revérifier la confirmation.
    this.form.controls.password.valueChanges
      .pipe(takeUntilDestroyed(inject(DestroyRef)))
      .subscribe(() => this.form.controls.passwordConfirmation.updateValueAndValidity());
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.isSubmitting.set(true);
    this.errorMessage.set(null);

    const { username, email, password } = this.form.getRawValue();
    this.authStore.register({ username, email, password }).subscribe({
      next: () => void this.router.navigateByUrl('/'),
      error: (error: unknown) => {
        this.isSubmitting.set(false);
        this.showServerError(error);
      },
    });
  }

  private showServerError(error: unknown): void {
    const apiError = getApiError(error);
    const field = apiError ? FIELD_ERROR_CODES[apiError.code] : undefined;
    if (apiError && field) {
      this.form.controls[field].setErrors({ server: apiError.message });
      this.form.controls[field].markAsTouched();
      return;
    }
    this.errorMessage.set(apiError?.message ?? 'Inscription impossible pour le moment. Réessayez.');
  }
}
