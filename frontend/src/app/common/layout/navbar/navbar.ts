import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter, map, startWith } from 'rxjs';
import { AuthService } from '../../../core/auth/auth.service';
import { NotificationsService } from '../../../core/notifications/notifications.service';
import { ThemeService } from '../../../core/theme/theme.service';
import { UserPreferencesService } from '../../../core/user/user-preferences.service';
import { ROUTE_META_MAP, getDefaultRouteForRoles } from '../config/navigation.config';
import { LayoutUiService } from '../services/layout-ui.service';

@Component({
  selector: 'app-navbar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  templateUrl: './navbar.html',
  styleUrl: './navbar.css',
})
export class Navbar {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  protected readonly theme = inject(ThemeService);
  protected readonly layoutUi = inject(LayoutUiService);
  protected readonly notifications = inject(NotificationsService);
  protected readonly userPrefs = inject(UserPreferencesService);

  protected readonly user = this.auth.user;
  protected readonly homeRoute = computed(() => getDefaultRouteForRoles(this.auth.roles()));
  protected readonly unreadCount = this.notifications.unreadCount;
  protected readonly notifPrefs = this.notifications.preferences;

  private readonly currentUrl = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map((event) => event.urlAfterRedirects),
      startWith(this.router.url || '/dashboard')
    ),
    { initialValue: this.router.url || '/dashboard' }
  );

  protected readonly pageMeta = computed(() => {
    const clean = this.currentUrl().split('?')[0].split('#')[0];
    const segment = '/' + (clean.split('/').filter(Boolean).at(0) ?? 'dashboard');
    return (
      ROUTE_META_MAP[segment] ?? {
        title: 'Panel Comercial Textil',
        subtitle: 'Gestión de inventario, ventas POS y facturación',
      }
    );
  });

  protected openNotifications(): void {
    this.notifications.ensureLoaded();
    this.layoutUi.openNotifications();
  }

  protected openProfile(): void {
    this.layoutUi.openProfile();
  }
}
