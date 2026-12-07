import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { SIDEBAR_NAV_ITEMS, filterNavByRoles, getDefaultRouteForRoles } from '../config/navigation.config';
import { LayoutUiService } from '../services/layout-ui.service';

@Component({
  selector: 'app-sidebar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './sidebar.html',
  styleUrl: './sidebar.css',
})
export class Sidebar {
  private readonly auth = inject(AuthService);
  protected readonly layoutUi = inject(LayoutUiService);

  readonly collapsed = input<boolean | null>(null);
  readonly toggleCollapsed = output<void>();

  protected readonly user = this.auth.user;
  protected readonly isCollapsed = computed(
    () => this.collapsed() ?? this.layoutUi.sidebarCollapsed()
  );

  protected readonly visibleItems = computed(() =>
    filterNavByRoles(SIDEBAR_NAV_ITEMS, this.auth.roles())
  );
  protected readonly homeRoute = computed(() => getDefaultRouteForRoles(this.auth.roles()));

  protected handleToggleCollapse(): void {
    this.layoutUi.toggleSidebar();
    this.toggleCollapsed.emit();
  }

  protected openSupport(): void {
    this.layoutUi.openSupport();
  }

  protected openSettings(): void {
    this.layoutUi.openSettings();
  }

  protected logout(): void {
    this.auth.logout(true);
  }
}
