import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';

import type { User } from '@studyshare/shared';

/** Carte du compte en bas du menu latéral : initiale, nom, formation ou rôle ; ouvre le profil. */
@Component({
  selector: 'app-account-card',
  imports: [MatIconModule, RouterLink],
  templateUrl: './account-card.component.html',
  styleUrl: './account-card.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccountCardComponent {
  readonly user = input.required<User>();

  protected readonly initial = computed(() => this.user().username.charAt(0).toUpperCase());

  /** Le rôle de modérateur, sinon la formation et le niveau (« Étudiant » s'ils sont vides). */
  protected readonly subtitle = computed(() => {
    const user = this.user();
    if (user.role === 'moderator') return 'Modérateur';
    return [user.program, user.level].filter(Boolean).join(' · ') || 'Étudiant';
  });
}
