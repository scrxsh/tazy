import { ChangeDetectionStrategy, Component, OnInit, PLATFORM_ID, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { RouterOutlet } from '@angular/router';
import { NotificationsService } from '../../core/notifications/notifications.service';
import { NotificationsModal } from '../../shared/overlays/notifications-modal/notifications-modal';
import { ProfileModal } from '../../shared/overlays/profile-modal/profile-modal';
import { SettingsModal } from '../../shared/overlays/settings-modal/settings-modal';
import { SupportModal } from '../../shared/overlays/support-modal/support-modal';
import { ChatbotFab } from '../../shared/ui/chatbot-fab/chatbot-fab';
import { BottomNav } from './bottom-nav/bottom-nav';
import { Navbar } from './navbar/navbar';
import { LayoutUiService } from './services/layout-ui.service';
import { Sidebar } from './sidebar/sidebar';

@Component({
  selector: 'app-layout',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterOutlet,
    Sidebar,
    Navbar,
    BottomNav,
    SettingsModal,
    NotificationsModal,
    ProfileModal,
    SupportModal,
    ChatbotFab,
  ],
  host: {
    '(document:keydown.escape)': 'onEscape()',
  },
  templateUrl: './layout.html',
  styleUrl: './layout.css',
})
export class Layout implements OnInit {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly notifications = inject(NotificationsService);
  protected readonly layoutUi = inject(LayoutUiService);

  ngOnInit(): void {
    if (isPlatformBrowser(this.platformId)) {
      this.notifications.ensureLoaded();
    }
  }

  protected onEscape(): void {
    this.layoutUi.closeAllOverlays();
  }
}
