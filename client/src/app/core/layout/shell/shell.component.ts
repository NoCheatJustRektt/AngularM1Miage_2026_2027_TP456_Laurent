import { BreakpointObserver, Breakpoints } from '@angular/cdk/layout';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { MatMenuModule } from '@angular/material/menu';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';
import {
  type IsActiveMatchOptions,
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from '@angular/router';
import { map } from 'rxjs';

import { SEARCH_QUERY_MAX_LENGTH } from '@studyshare/shared';

import { AuthStore } from '../../auth/auth.store';
import { AccountCardComponent } from '../account-card/account-card.component';

interface NavigationItem {
  label: string;
  icon: string;
  path: string;
  activeOptions: IsActiveMatchOptions;
}

/** Groupe d'entrées du menu, sous un petit titre. */
interface NavigationSection {
  title: string;
  items: NavigationItem[];
}

/**
 * Une entrée du menu reste active sur ses sous-pages (/groups/:id…), quels que soient les
 * paramètres (?q=…). L'accueil (« / ») ne l'est que sur son chemin exact.
 */
function navigationItem(label: string, icon: string, path: string): NavigationItem {
  return {
    label,
    icon,
    path,
    activeOptions: {
      paths: path === '/' ? 'exact' : 'subset',
      queryParams: 'ignored',
      matrixParams: 'ignored',
      fragment: 'ignored',
    },
  };
}

/** Structure commune à toutes les pages : barre du haut, menu latéral et contenu. */
@Component({
  selector: 'app-shell',
  imports: [
    AccountCardComponent,
    MatButtonModule,
    MatIconModule,
    MatListModule,
    MatMenuModule,
    MatSidenavModule,
    MatToolbarModule,
    ReactiveFormsModule,
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
  ],
  templateUrl: './shell.component.html',
  styleUrl: './shell.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShellComponent {
  private readonly authStore = inject(AuthStore);
  private readonly router = inject(Router);

  protected readonly user = this.authStore.user;

  // Le menu s'enrichit à chaque étape de la feuille de route (docs/ROADMAP.md).
  private readonly baseNavigationSections: NavigationSection[] = [
    {
      title: 'Découvrir',
      items: [
        navigationItem('Accueil', 'home', '/'),
        navigationItem('Recherche', 'search', '/search'),
      ],
    },
    { title: 'Mon espace', items: [navigationItem('Mes fiches', 'description', '/my-sheets')] },
    {
      title: 'Communauté',
      items: [
        navigationItem('Amis', 'group', '/friends'),
        navigationItem('Groupes', 'groups', '/groups'),
      ],
    },
  ];

  /** Les modérateurs ont en plus la section « Administration ». */
  protected readonly navigationSections = computed(() =>
    this.user()?.role === 'moderator'
      ? [
          ...this.baseNavigationSections,
          {
            title: 'Administration',
            items: [navigationItem('Modération', 'gavel', '/moderation')],
          },
        ]
      : this.baseNavigationSections,
  );

  protected readonly quickSearch = new FormControl('', { nonNullable: true });
  protected readonly searchMaxLength = SEARCH_QUERY_MAX_LENGTH;

  protected readonly isHandset = toSignal(
    inject(BreakpointObserver)
      .observe(Breakpoints.Handset)
      .pipe(map((state) => state.matches)),
    { initialValue: false },
  );

  private readonly isMenuOpenOnHandset = signal(false);

  /** Sur ordinateur le menu est toujours ouvert ; sur téléphone il s'ouvre avec le bouton ☰. */
  protected readonly isMenuOpen = computed(() => !this.isHandset() || this.isMenuOpenOnHandset());

  protected toggleMenu(): void {
    this.isMenuOpenOnHandset.update((isOpen) => !isOpen);
  }

  protected closeMenuOnHandset(): void {
    this.isMenuOpenOnHandset.set(false);
  }

  /** Recherche rapide : ouvre la page Recherche avec ces mots-clés. */
  protected submitQuickSearch(event: Event): void {
    event.preventDefault();
    const q = this.quickSearch.value.trim();
    void this.router.navigate(['/search'], { queryParams: q ? { q } : {} });
    this.quickSearch.setValue('');
  }

  protected logout(): void {
    this.authStore.logout();
  }
}
