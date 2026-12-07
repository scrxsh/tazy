import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { NotificationItem } from '../../../core/notifications/notification.models';
import { NotificationsService } from '../../../core/notifications/notifications.service';
import { LayoutUiService } from '../../../common/layout/services/layout-ui.service';

type InboxFilter = 'all' | 'unread' | 'critical';

@Component({
  selector: 'app-notifications-modal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [],
  templateUrl: './notifications-modal.html',
})
export class NotificationsModal {
  protected readonly notifications = inject(NotificationsService);
  protected readonly layoutUi = inject(LayoutUiService);
  private readonly router = inject(Router);

  protected readonly inboxFilter = signal<InboxFilter>('all');

  protected readonly filteredInbox = computed(() => {
    const items = this.notifications.items();
    const filter = this.inboxFilter();
    if (filter === 'unread') {
      return items.filter((item) => !item.read);
    }
    if (filter === 'critical') {
      return items.filter((item) => item.severity === 'Critica' || item.severity === 'Advertencia');
    }
    return items;
  });

  protected close(): void {
    this.layoutUi.closeOverlay();
  }

  protected openDestination(item: NotificationItem): void {
    this.notifications.markAsRead(item.id);
    this.layoutUi.closeOverlay();
    void this.router.navigateByUrl(item.route);
  }
}
