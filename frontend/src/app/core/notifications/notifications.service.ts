import { Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { catchError, of, take } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { getDefaultRouteForRoles } from '../../common/layout/config/navigation.config';
import { DashboardRepository } from '../repositories/ventas.repository';
import { ToastService } from '../ui/toast.service';
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  DEFAULT_SYSTEM_NOTIFICATIONS,
  NotificationItem,
  NotificationPreferences,
  NotificationSectionId,
} from './notification.models';

const PREFS_STORAGE_KEY = 'tazy.notifications.prefs';
const READ_STORAGE_KEY = 'tazy.notifications.read';
const DISMISSED_STORAGE_KEY = 'tazy.notifications.dismissed';

@Injectable({ providedIn: 'root' })
export class NotificationsService {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly dashboardRepo = inject(DashboardRepository, { optional: true });
  private readonly auth = inject(AuthService, { optional: true });
  private readonly toast = inject(ToastService, { optional: true });

  readonly activeSection = signal<NotificationSectionId>('inbox');
  readonly loading = signal<boolean>(false);
  readonly preferences = signal<NotificationPreferences>(this.loadPreferences());
  readonly readIds = signal<readonly string[]>(this.loadIdList(READ_STORAGE_KEY));
  readonly dismissedIds = signal<readonly string[]>(this.loadIdList(DISMISSED_STORAGE_KEY));

  private readonly liveItems = signal<readonly Omit<NotificationItem, 'read'>[]>([]);
  private readonly customItems = signal<readonly Omit<NotificationItem, 'read'>[]>([]);
  private initialLoaded = false;

  readonly items = computed<readonly NotificationItem[]>(() => {
    const readSet = new Set(this.readIds());
    const dismissedSet = new Set(this.dismissedIds());
    const combined = [
      ...this.customItems(),
      ...this.liveItems(),
      ...DEFAULT_SYSTEM_NOTIFICATIONS,
    ];

    const seen = new Set<string>();
    const list: NotificationItem[] = [];
    for (const raw of combined) {
      if (seen.has(raw.id) || dismissedSet.has(raw.id)) {
        continue;
      }
      seen.add(raw.id);
      list.push({
        ...raw,
        read: readSet.has(raw.id),
      });
    }
    return list;
  });

  readonly unreadCount = computed(() => this.items().filter((item) => !item.read).length);

  readonly urgentItems = computed(() =>
    this.items().filter(
      (item) => item.severity === 'Critica' || item.severity === 'Advertencia'
    )
  );

  ensureLoaded(): void {
    if (!this.initialLoaded) {
      this.refresh();
    }
  }

  refresh(): void {
    if (!isPlatformBrowser(this.platformId) || !this.dashboardRepo) {
      return;
    }
    if (this.auth && !this.auth.isAuthenticated()) {
      return;
    }

    this.initialLoaded = true;
    this.loading.set(true);
    this.dashboardRepo
      .resumen()
      .pipe(
        take(1),
        catchError(() => of(null))
      )
      .subscribe((resumen) => {
        this.loading.set(false);
        if (!resumen) {
          return;
        }

        const nextLive: Omit<NotificationItem, 'read'>[] = [];

        for (const prod of resumen.productosStockBajo.slice(0, 6)) {
          const isOut = prod.stock <= 0;
          nextLive.push({
            id: `stock-${prod.id}`,
            title: isOut ? `Stock agotado: ${prod.nombre}` : `Stock bajo: ${prod.nombre}`,
            message: isOut
              ? `Prenda ${prod.sku} (Talla ${prod.talla}) sin existencias; mínimo ${prod.stockMinimo} uds.`
              : `Quedan ${prod.stock} uds de ${prod.sku} (Talla ${prod.talla}); mínimo ${prod.stockMinimo}.`,
            severity: isOut ? 'Critica' : 'Advertencia',
            category: 'Inventario',
            dateLabel: isOut ? 'Urgente' : 'Revisar',
            route: '/productos',
            source: 'inventory',
          });
        }

        for (const venta of resumen.ultimasVentas) {
          if (venta.estado === 'ANULADA') {
            nextLive.push({
              id: `venta-anulada-${venta.id}`,
              title: `Factura anulada: ${venta.numeroFactura}`,
              message: `Operación de ${venta.clienteNombre} marcada como anulada.`,
              severity: 'Advertencia',
              category: 'Ventas POS',
              dateLabel: 'Historial',
              route: '/ventas',
              source: 'sales',
            });
          }
        }

        this.liveItems.set(nextLive);
      });
  }

  selectSection(section: NotificationSectionId): void {
    this.activeSection.set(section);
  }

  markAsRead(id: string): void {
    if (this.readIds().includes(id)) {
      return;
    }
    const next = [...this.readIds(), id];
    this.readIds.set(next);
    this.saveIdList(READ_STORAGE_KEY, next);
  }

  toggleRead(id: string): void {
    const current = this.readIds();
    const next = current.includes(id) ? current.filter((x) => x !== id) : [...current, id];
    this.readIds.set(next);
    this.saveIdList(READ_STORAGE_KEY, next);
  }

  markAllAsRead(): void {
    const next = Array.from(new Set([...this.readIds(), ...this.items().map((i) => i.id)]));
    this.readIds.set(next);
    this.saveIdList(READ_STORAGE_KEY, next);
  }

  dismiss(id: string): void {
    if (this.dismissedIds().includes(id)) {
      return;
    }
    const next = [...this.dismissedIds(), id];
    this.dismissedIds.set(next);
    this.saveIdList(DISMISSED_STORAGE_KEY, next);
  }

  restoreDefaults(): void {
    this.dismissedIds.set([]);
    this.readIds.set([]);
    this.saveIdList(DISMISSED_STORAGE_KEY, []);
    this.saveIdList(READ_STORAGE_KEY, []);
  }

  updatePreference<K extends keyof NotificationPreferences>(
    key: K,
    value: NotificationPreferences[K]
  ): void {
    const next = { ...this.preferences(), [key]: value };
    this.preferences.set(next);
    if (isPlatformBrowser(this.platformId)) {
      try {
        localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignorar errores de almacenamiento.
      }
    }
    if (key === 'browserNotifications' && value) {
      this.requestBrowserPermission();
    }
  }

  sendTestNotification(): void {
    const id = `test-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const newItem: Omit<NotificationItem, 'read'> = {
      id,
      title: 'Aviso de prueba — Canal Tazy-SM activo',
      message: 'Las alertas de stock bajo, ventas y soporte funcionan correctamente.',
      severity: this.preferences().criticalOnly ? 'Critica' : 'Informativa',
      category: 'Sistema',
      dateLabel: 'Ahora',
      route: getDefaultRouteForRoles(this.auth?.roles() ?? []),
      source: 'system',
    };

    this.customItems.update((list) => [newItem, ...list].slice(0, 8));
    this.toast?.show(newItem.title, 'info');

    if (
      isPlatformBrowser(this.platformId) &&
      this.preferences().browserNotifications &&
      typeof Notification !== 'undefined' &&
      Notification.permission === 'granted'
    ) {
      try {
        new Notification(newItem.title, { body: newItem.message });
      } catch {
        // Ignorar errores en entornos headless.
      }
    }
  }

  requestBrowserPermission(): void {
    if (
      !isPlatformBrowser(this.platformId) ||
      typeof Notification === 'undefined' ||
      typeof Notification.requestPermission !== 'function'
    ) {
      return;
    }
    if (Notification.permission === 'default') {
      Notification.requestPermission().catch(() => undefined);
    }
  }

  private loadPreferences(): NotificationPreferences {
    if (!isPlatformBrowser(this.platformId)) {
      return { ...DEFAULT_NOTIFICATION_PREFERENCES };
    }
    try {
      const raw = localStorage.getItem(PREFS_STORAGE_KEY);
      if (!raw) {
        return { ...DEFAULT_NOTIFICATION_PREFERENCES };
      }
      const parsed = JSON.parse(raw) as Partial<NotificationPreferences>;
      return {
        showBadge: parsed.showBadge ?? DEFAULT_NOTIFICATION_PREFERENCES.showBadge,
        animateBell: parsed.animateBell ?? DEFAULT_NOTIFICATION_PREFERENCES.animateBell,
        criticalOnly: parsed.criticalOnly ?? DEFAULT_NOTIFICATION_PREFERENCES.criticalOnly,
        browserNotifications:
          parsed.browserNotifications ?? DEFAULT_NOTIFICATION_PREFERENCES.browserNotifications,
      };
    } catch {
      return { ...DEFAULT_NOTIFICATION_PREFERENCES };
    }
  }

  private loadIdList(key: string): string[] {
    if (!isPlatformBrowser(this.platformId)) {
      return [];
    }
    try {
      const raw = localStorage.getItem(key);
      if (!raw) {
        return [];
      }
      const parsed: unknown = JSON.parse(raw);
      return Array.isArray(parsed)
        ? parsed.filter((entry): entry is string => typeof entry === 'string')
        : [];
    } catch {
      return [];
    }
  }

  private saveIdList(key: string, ids: readonly string[]): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }
    try {
      localStorage.setItem(key, JSON.stringify(ids));
    } catch {
      // Ignorar errores de almacenamiento.
    }
  }
}
