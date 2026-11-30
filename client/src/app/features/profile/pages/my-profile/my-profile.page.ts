import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';

import { BIO_MAX_LENGTH, type Level, LEVELS, PROGRAM_MAX_LENGTH } from '@studyshare/shared';

import { AuthStore } from '../../../../core/auth/auth.store';
import { NotificationService } from '../../../../core/notifications/notification.service';
import { getApiErrorMessage } from '../../../../shared/utils/api-errors';
import { getErrorMessage } from '../../../../shared/utils/form-errors';
import { LEVEL_LABELS } from '../../../../shared/utils/labels';
import { UsersApi } from '../../data/users.api';

const MEGABYTE = 1024 * 1024;

/** Page « Mon profil » : informations du compte et champs modifiables. */
@Component({
  selector: 'app-my-profile-page',
  imports: [
    MatButtonModule,
    MatCardModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
    ReactiveFormsModule,
  ],
  templateUrl: './my-profile.page.html',
  styleUrl: './my-profile.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MyProfilePage {
  private readonly authStore = inject(AuthStore);
  private readonly usersApi = inject(UsersApi);
  private readonly notifications = inject(NotificationService);

  protected readonly user = this.authStore.user;
  protected readonly levelOptions = LEVELS.map((level) => ({
    value: level,
    label: LEVEL_LABELS[level],
  }));
  protected readonly bioMaxLength = BIO_MAX_LENGTH;
  protected readonly getErrorMessage = getErrorMessage;

  protected readonly memberSince = computed(() => {
    const createdAt = this.user()?.createdAt;
    return createdAt ? new Date(createdAt).toLocaleDateString('fr-FR') : '';
  });
  protected readonly storageUsedMb = computed(() =>
    ((this.user()?.storageUsed ?? 0) / MEGABYTE).toFixed(1).replace('.', ','),
  );

  protected readonly form = inject(NonNullableFormBuilder).group({
    program: [this.user()?.program ?? '', Validators.maxLength(PROGRAM_MAX_LENGTH)],
    level: [this.user()?.level ?? (null as Level | null)],
    bio: [this.user()?.bio ?? '', Validators.maxLength(BIO_MAX_LENGTH)],
  });
  protected readonly isSaving = signal(false);

  protected save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.isSaving.set(true);

    this.usersApi.updateMe(this.form.getRawValue()).subscribe({
      next: (user) => {
        this.authStore.updateUser(user);
        this.form.markAsPristine();
        this.isSaving.set(false);
        this.notifications.success('Profil enregistré.');
      },
      error: (error: unknown) => {
        this.isSaving.set(false);
        this.notifications.error(
          getApiErrorMessage(error, "Le profil n'a pas pu être enregistré."),
        );
      },
    });
  }

  protected logout(): void {
    this.authStore.logout();
  }
}
