import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from '@ng-native/components';
import { NgIcon } from '@ng-native/icons';
import { NativeHeader, NativeNavigation, TabSafeAreaView } from '@ng-native/router';
import { AuthService } from '../../core/auth/auth.service';
import { DashboardRepository, DashboardResumenDto } from '../../core/repositories/ventas.repository';
import { extractApiError, formatCop, formatShortDate } from '../../core/utils/format.utils';

@Component({
  selector: 'app-dashboard',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ActivityIndicator,
    NativeHeader,
    NgIcon,
    Pressable,
    RefreshControl,
    ScrollView,
    TabSafeAreaView,
    Text,
    View,
  ],
  template: `
    <native-header [hidden]="true" />
    <tab-safe-area-view class="screen">
      <scroll-view class="scroll">
        <refresh-control [refreshing]="refreshing()" (refresh)="cargarResumen(true)" />
        <view class="container">
          <view class="top-row">
            <view class="greeting">
              <text class="title">Hola, {{ auth.user()?.username ?? 'Equipo' }}</text>
              <text class="subtitle">Resumen comercial · Tazy-SM</text>
            </view>
            <pressable
              accessibilityRole="button"
              accessibilityLabel="Actualizar resumen"
              class="refresh-btn"
              (press)="cargarResumen(true)"
            >
              <ng-icon name="lucideRefreshCw" [size]="18" color="#2653b5" />
            </pressable>
          </view>

          @if (!canViewBi()) {
            <view class="card">
              <text class="card-title">Acceso operativo</text>
              <text class="muted">
                El resumen BI completo está disponible para roles ADMIN y ALMACEN.
              </text>
              <view class="quick-actions">
                @if (canSell()) {
                  <pressable
                    accessibilityRole="button"
                    class="primary-btn"
                    (press)="goToTab('/tabs/ventas')"
                  >
                    <ng-icon name="lucideShoppingCart" [size]="18" color="#ffffff" />
                    <text class="primary-btn-text">Ir a Ventas y POS</text>
                  </pressable>
                }
                <pressable
                  accessibilityRole="button"
                  class="secondary-btn"
                  (press)="goToTab('/tabs/productos')"
                >
                  <ng-icon name="lucidePackage" [size]="18" color="#00174b" />
                  <text class="secondary-btn-text">Explorar Catálogo</text>
                </pressable>
              </view>
            </view>
          } @else if (loading() && !resumen()) {
            <view class="center-box">
              <activity-indicator size="large" color="#2653b5" />
              <text class="muted">Cargando métricas comerciales...</text>
            </view>
          } @else if (error()) {
            <view class="error-card">
              <ng-icon name="lucideAlertTriangle" [size]="22" color="#ba1a1a" />
              <text class="error-text">{{ error() }}</text>
              <pressable accessibilityRole="button" class="retry-btn" (press)="cargarResumen(false)">
                <text class="retry-text">Reintentar</text>
              </pressable>
            </view>
          } @else if (resumen(); as data) {
            <view class="kpi-grid">
              <view class="kpi-row">
                <view class="kpi-card kpi-card--primary">
                  <text class="kpi-label">Ingresos del mes</text>
                  <text class="kpi-value">{{ formatCop(data.ingresosMes) }}</text>
                  <text class="kpi-foot">Ventas hoy: {{ data.ventasHoy }}</text>
                </view>
                <view class="kpi-card">
                  <text class="kpi-label">Ingresos totales</text>
                  <text class="kpi-value">{{ formatCop(data.ingresosTotales) }}</text>
                  <text class="kpi-foot">Facturas: {{ data.ventasTotales }}</text>
                </view>
              </view>

              <view class="kpi-row">
                <view class="kpi-card">
                  <text class="kpi-label">Prendas activas</text>
                  <text class="kpi-value">{{ data.productosActivos }}</text>
                  <text class="kpi-foot">Clientes: {{ data.clientesActivos }}</text>
                </view>
                <view
                  class="kpi-card"
                  [class.kpi-card--warn]="data.stockBajoCount > 0"
                >
                  <text class="kpi-label">Alertas stock bajo</text>
                  <text class="kpi-value">{{ data.stockBajoCount }}</text>
                  <text class="kpi-foot">Bajo umbral mínimo</text>
                </view>
              </view>
            </view>

            <view class="card">
              <view class="section-header">
                <text class="card-title">Alertas de stock bajo</text>
                <text class="badge-count">{{ data.productosStockBajo.length }}</text>
              </view>
              @if (data.productosStockBajo.length === 0) {
                <text class="muted">Sin alertas de reposición por ahora.</text>
              } @else {
                @for (prod of data.productosStockBajo.slice(0, 6); track prod.id) {
                  <pressable
                    accessibilityRole="button"
                    class="list-item"
                    (press)="openProducto(prod.id)"
                  >
                    <view class="list-copy">
                      <text class="list-title">{{ prod.nombre }}</text>
                      <text class="list-sub">
                        {{ prod.sku }} · Talla {{ prod.talla }} · Mín {{ prod.stockMinimo }}
                      </text>
                    </view>
                    <view class="stock-pill stock-pill--warn">
                      <text class="stock-pill-text">{{ prod.stock }} uds</text>
                    </view>
                    <ng-icon name="lucideChevronRight" [size]="16" color="#757780" />
                  </pressable>
                }
              }
            </view>

            <view class="card">
              <text class="card-title">Top prendas</text>
              @if (data.topProductos.length === 0) {
                <text class="muted">Aún no hay ventas registradas.</text>
              } @else {
                @for (top of data.topProductos.slice(0, 5); track top.productoId) {
                  <pressable
                    accessibilityRole="button"
                    class="list-item"
                    (press)="openProducto(top.productoId)"
                  >
                    <view class="list-copy">
                      <text class="list-title">{{ top.nombre }}</text>
                      <text class="list-sub">{{ top.sku }} · {{ top.unidadesVendidas }} uds</text>
                    </view>
                    <text class="amount-text">{{ formatCop(top.ingresos) }}</text>
                  </pressable>
                }
              }
            </view>

            <view class="card">
              <text class="card-title">Últimas ventas</text>
              @if (data.ultimasVentas.length === 0) {
                <text class="muted">No hay facturas recientes.</text>
              } @else {
                @for (v of data.ultimasVentas.slice(0, 6); track v.id) {
                  <view class="list-item">
                    <view class="list-copy">
                      <text class="list-title">{{ v.numeroFactura }} · {{ v.clienteNombre }}</text>
                      <text class="list-sub">
                        {{ formatShortDate(v.fechaVenta) }} · {{ v.metodoPago }}
                      </text>
                    </view>
                    <view class="sale-right">
                      <text class="amount-text">{{ formatCop(v.totalPagado) }}</text>
                      <view
                        class="status-pill"
                        [class.status-pill--void]="v.estado === 'ANULADA'"
                      >
                        <text
                          class="status-pill-text"
                          [class.status-pill-text--void]="v.estado === 'ANULADA'"
                        >
                          {{ v.estado }}
                        </text>
                      </view>
                    </view>
                  </view>
                }
              }
            </view>
          }
        </view>
      </scroll-view>
    </tab-safe-area-view>
  `,
  styles: `
    :host {
      flex: 1;
    }
    .screen {
      flex: 1;
      background-color: var(--md-sys-color-surface);
    }
    .scroll {
      flex: 1;
    }
    .container {
      padding: 16px 16px 32px 16px;
      gap: 14px;
    }
    .top-row {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
    }
    .greeting {
      flex: 1;
      gap: 2px;
    }
    .title {
      font-size: 24px;
      font-weight: 700;
      color: var(--md-sys-color-on-surface);
    }
    .subtitle {
      font-size: 13px;
      color: var(--md-sys-color-on-surface-variant);
    }
    .refresh-btn {
      width: 42px;
      height: 42px;
      border-radius: 21px;
      background-color: var(--md-sys-color-surface-container-low);
      border-width: 1px;
      border-color: var(--md-sys-color-outline-variant);
      align-items: center;
      justify-content: center;
    }
    .center-box {
      padding: 40px 16px;
      align-items: center;
      gap: 12px;
    }
    .error-card {
      background-color: var(--md-sys-color-error-container);
      border-radius: 18px;
      padding: 16px;
      gap: 10px;
      align-items: flex-start;
    }
    .error-text {
      font-size: 13px;
      color: var(--md-sys-color-on-error-container);
    }
    .retry-btn {
      padding: 8px 14px;
      border-radius: 16px;
      background-color: var(--md-sys-color-error);
    }
    .retry-text {
      font-size: 12px;
      font-weight: 700;
      color: var(--md-sys-color-on-error);
    }
    .kpi-grid {
      gap: 10px;
    }
    .kpi-row {
      flex-direction: row;
      gap: 10px;
    }
    .kpi-card {
      flex: 1;
      background-color: var(--md-sys-color-surface-container-low);
      border-radius: 18px;
      padding: 14px;
      border-width: 1px;
      border-color: var(--md-sys-color-outline-variant);
      gap: 4px;
    }
    .kpi-card--primary {
      background-color: var(--md-sys-color-primary-container);
      border-color: var(--md-sys-color-primary);
    }
    .kpi-card--warn {
      background-color: var(--md-sys-color-warning-container);
      border-color: var(--md-sys-color-warning);
    }
    .kpi-label {
      font-size: 12px;
      font-weight: 600;
      color: var(--md-sys-color-on-surface-variant);
    }
    .kpi-value {
      font-size: 19px;
      font-weight: 700;
      color: var(--md-sys-color-on-surface);
    }
    .kpi-foot {
      font-size: 11px;
      color: var(--md-sys-color-on-surface-variant);
    }
    .card {
      background-color: var(--md-sys-color-surface-container-low);
      border-radius: 20px;
      padding: 16px;
      border-width: 1px;
      border-color: var(--md-sys-color-outline-variant);
      gap: 10px;
    }
    .section-header {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
    }
    .card-title {
      font-size: 16px;
      font-weight: 700;
      color: var(--md-sys-color-on-surface);
    }
    .badge-count {
      font-size: 12px;
      font-weight: 700;
      color: var(--md-sys-color-on-primary-container);
      background-color: var(--md-sys-color-primary-container);
      padding: 2px 8px;
      border-radius: 999px;
    }
    .muted {
      font-size: 13px;
      color: var(--md-sys-color-on-surface-variant);
    }
    .quick-actions {
      gap: 10px;
      margin-top: 6px;
    }
    .primary-btn {
      flex-direction: row;
      align-items: center;
      justify-content: center;
      gap: 8px;
      min-height: 46px;
      border-radius: 23px;
      background-color: var(--md-sys-color-primary);
      padding: 12px 16px;
    }
    .primary-btn-text {
      font-size: 14px;
      font-weight: 700;
      color: var(--md-sys-color-on-primary);
    }
    .secondary-btn {
      flex-direction: row;
      align-items: center;
      justify-content: center;
      gap: 8px;
      min-height: 46px;
      border-radius: 23px;
      background-color: var(--md-sys-color-primary-container);
      padding: 12px 16px;
    }
    .secondary-btn-text {
      font-size: 14px;
      font-weight: 700;
      color: var(--md-sys-color-on-primary-container);
    }
    .list-item {
      flex-direction: row;
      align-items: center;
      gap: 10px;
      padding-top: 10px;
      border-top-width: 1px;
      border-top-color: var(--md-sys-color-outline-variant);
    }
    .list-copy {
      flex: 1;
      gap: 2px;
    }
    .list-title {
      font-size: 14px;
      font-weight: 600;
      color: var(--md-sys-color-on-surface);
    }
    .list-sub {
      font-size: 12px;
      color: var(--md-sys-color-on-surface-variant);
    }
    .stock-pill {
      padding: 4px 10px;
      border-radius: 999px;
      background-color: var(--md-sys-color-success-container);
    }
    .stock-pill--warn {
      background-color: var(--md-sys-color-warning-container);
    }
    .stock-pill-text {
      font-size: 11px;
      font-weight: 700;
      color: var(--md-sys-color-on-warning-container);
    }
    .sale-right {
      align-items: flex-end;
      gap: 4px;
    }
    .amount-text {
      font-size: 14px;
      font-weight: 700;
      color: var(--md-sys-color-on-surface);
    }
    .status-pill {
      padding: 2px 8px;
      border-radius: 999px;
      background-color: var(--md-sys-color-success-container);
    }
    .status-pill--void {
      background-color: var(--md-sys-color-error-container);
    }
    .status-pill-text {
      font-size: 10px;
      font-weight: 700;
      color: var(--md-sys-color-on-success-container);
    }
    .status-pill-text--void {
      color: var(--md-sys-color-on-error-container);
    }
  `,
})
export class DashboardPage implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly dashboardRepo = inject(DashboardRepository);
  private readonly router = inject(Router);
  private readonly nativeNav = inject(NativeNavigation, { optional: true });

  protected readonly loading = signal(false);
  protected readonly refreshing = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly resumen = signal<DashboardResumenDto | null>(null);

  protected readonly canViewBi = computed(() => this.auth.hasAnyRole(['ADMIN', 'ALMACEN']));
  protected readonly canSell = computed(() => this.auth.hasAnyRole(['ADMIN', 'VENDEDOR']));
  protected readonly formatCop = formatCop;
  protected readonly formatShortDate = formatShortDate;

  ngOnInit(): void {
    if (this.canViewBi()) {
      this.cargarResumen(false);
    }
  }

  protected cargarResumen(isRefresh: boolean): void {
    if (!this.canViewBi()) return;
    if (isRefresh) {
      this.refreshing.set(true);
    } else {
      this.loading.set(true);
    }
    this.error.set(null);

    this.dashboardRepo.resumen().subscribe({
      next: (data) => {
        this.resumen.set(data);
        this.loading.set(false);
        this.refreshing.set(false);
      },
      error: (err) => {
        this.error.set(extractApiError(err, 'No se pudo cargar el resumen BI'));
        this.loading.set(false);
        this.refreshing.set(false);
      },
    });
  }

  protected openProducto(id: number): void {
    if (this.nativeNav) {
      void this.nativeNav.push(['/producto', id]);
    } else {
      void this.router.navigate(['/producto', id]);
    }
  }

  protected goToTab(route: string): void {
    void this.router.navigate([route]);
  }
}
