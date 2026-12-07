import { Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

export type LayoutOverlayId = 'none' | 'settings' | 'notifications' | 'profile' | 'support';

const SIDEBAR_COLLAPSED_KEY = 'tazy.sidebar.collapsed';

@Injectable({ providedIn: 'root' })
export class LayoutUiService {
  private readonly platformId = inject(PLATFORM_ID);

  readonly sidebarCollapsed = signal<boolean>(this.readCollapsedState());
  readonly activeOverlay = signal<LayoutOverlayId>('none');
  readonly mobileMoreOpen = signal<boolean>(false);
  readonly chatbotOpen = signal<boolean>(false);

  readonly settingsOpen = computed(() => this.activeOverlay() === 'settings');
  readonly notificationsOpen = computed(() => this.activeOverlay() === 'notifications');
  readonly profileOpen = computed(() => this.activeOverlay() === 'profile');
  readonly supportOpen = computed(() => this.activeOverlay() === 'support');

  toggleSidebar(): void {
    const next = !this.sidebarCollapsed();
    this.sidebarCollapsed.set(next);
    if (isPlatformBrowser(this.platformId)) {
      try {
        localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(next));
      } catch {
        // Ignorar errores de almacenamiento.
      }
    }
  }

  setSidebarCollapsed(collapsed: boolean): void {
    this.sidebarCollapsed.set(collapsed);
    if (isPlatformBrowser(this.platformId)) {
      try {
        localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(collapsed));
      } catch {
        // Ignorar errores de almacenamiento.
      }
    }
  }

  openSettings(): void {
    this.mobileMoreOpen.set(false);
    this.chatbotOpen.set(false);
    this.activeOverlay.set('settings');
  }

  openNotifications(): void {
    this.mobileMoreOpen.set(false);
    this.chatbotOpen.set(false);
    this.activeOverlay.set('notifications');
  }

  openProfile(): void {
    this.mobileMoreOpen.set(false);
    this.chatbotOpen.set(false);
    this.activeOverlay.set('profile');
  }

  openSupport(): void {
    this.mobileMoreOpen.set(false);
    this.chatbotOpen.set(false);
    this.activeOverlay.set('support');
  }

  toggleChatbot(): void {
    this.mobileMoreOpen.set(false);
    this.activeOverlay.set('none');
    this.chatbotOpen.update((v) => !v);
  }

  closeChatbot(): void {
    this.chatbotOpen.set(false);
  }

  closeOverlay(): void {
    this.activeOverlay.set('none');
  }

  toggleMobileMore(): void {
    this.activeOverlay.set('none');
    this.chatbotOpen.set(false);
    this.mobileMoreOpen.update((v) => !v);
  }

  closeMobileMore(): void {
    this.mobileMoreOpen.set(false);
  }

  closeAllOverlays(): void {
    this.activeOverlay.set('none');
    this.mobileMoreOpen.set(false);
    this.chatbotOpen.set(false);
  }

  private readCollapsedState(): boolean {
    if (!isPlatformBrowser(this.platformId)) {
      return false;
    }
    try {
      return localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === 'true';
    } catch {
      return false;
    }
  }
}
