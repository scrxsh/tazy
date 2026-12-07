import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { getMobileNavigation } from '../config/navigation.config';
import { LayoutUiService } from '../services/layout-ui.service';

@Component({
  selector: 'app-bottom-nav',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './bottom-nav.html',
})
export class BottomNav {
  private readonly auth = inject(AuthService);
  protected readonly layoutUi = inject(LayoutUiService);

  protected readonly mobileNav = computed(() => getMobileNavigation(this.auth.roles()));
  protected readonly moreOpen = this.layoutUi.mobileMoreOpen;

  protected toggleMore(): void {
    this.layoutUi.toggleMobileMore();
  }

  protected closeMore(): void {
    this.layoutUi.closeMobileMore();
  }

  protected openSupport(): void {
    this.layoutUi.openSupport();
  }

  protected openSettings(): void {
    this.layoutUi.openSettings();
  }

  protected logout(): void {
    this.layoutUi.closeMobileMore();
    this.auth.logout(true);
  }
}
