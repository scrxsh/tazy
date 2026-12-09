import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
} from '@ng-native/components';
import { NgIcon } from '@ng-native/icons';
import { NativeHeader, TabSafeAreaView } from '@ng-native/router';
import { AuthService } from '../../core/auth/auth.service';
import { ProductoDto, ProductoRepository } from '../../core/repositories/catalogo.repository';
import {
  ClienteDto,
  ClienteRepository,
  EmpleadoDto,
  EmpleadoRepository,
} from '../../core/repositories/personas.repository';
import {
  EstadoVenta,
  MetodoPago,
  VentaDto,
  VentaRepository,
} from '../../core/repositories/ventas.repository';
import { ToastService } from '../../core/ui/toast.service';
import { extractApiError, formatCop, formatShortDate } from '../../core/utils/format.utils';

interface CarritoItem {
  producto: ProductoDto;
  cantidad: number;
}

type VentasTab = 'pos' | 'historial';

@Component({
  selector: 'app-ventas',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ActivityIndicator,
    Modal,
    NativeHeader,
    NgIcon,
    Pressable,
    RefreshControl,
    ScrollView,
    TabSafeAreaView,
    Text,
    TextInput,
    View,
  ],
  template: `
    <native-header [hidden]="true" />
    <tab-safe-area-view class="screen">
      <view class="header-bar">
        <text class="page-title">Ventas y POS</text>
        @if (canSell()) {
          <view class="segmented">
            <pressable
              accessibilityRole="button"
              class="seg-btn"
              [class.seg-btn--active]="activeTab() === 'pos'"
              (press)="activeTab.set('pos')"
            >
              <text class="seg-text" [class.seg-text--active]="activeTab() === 'pos'">
                POS ({{ unidadesCarrito() }})
              </text>
            </pressable>
            <pressable
              accessibilityRole="button"
              class="seg-btn"
              [class.seg-btn--active]="activeTab() === 'historial'"
              (press)="activeTab.set('historial')"
            >
              <text class="seg-text" [class.seg-text--active]="activeTab() === 'historial'">
                Historial
              </text>
            </pressable>
          </view>
        }
      </view>

      @if (!canSell()) {
        <view class="container">
          <view class="card">
            <text class="card-title">Módulo restringido</text>
            <text class="muted">
              El Punto de Venta y el historial de facturación requieren rol ADMIN o VENDEDOR.
            </text>
          </view>
        </view>
      } @else if (activeTab() === 'pos') {
        <scroll-view class="scroll" keyboardShouldPersistTaps="handled">
          <refresh-control [refreshing]="refreshing()" (refresh)="cargarTodo(true)" />
          <view class="container">
            <view class="card">
              <view class="section-row">
                <text class="card-title">Carrito actual</text>
                @if (carrito().length > 0) {
                  <text pressable class="clear-link" (press)="carrito.set([])">Vaciar</text>
                }
              </view>

              @if (carrito().length === 0) {
                <text class="muted">Agrega prendas del catálogo inferior para iniciar una venta.</text>
              } @else {
                @for (item of carrito(); track item.producto.id) {
                  <view class="cart-row">
                    <view class="cart-info">
                      <text class="item-name">{{ item.producto.nombre }}</text>
                      <text class="item-sub">
                        {{ formatCop(item.producto.precioFinal) }} c/u · Disp {{ item.producto.stock }}
                      </text>
                    </view>
                    <view class="qty-controls">
                      <pressable
                        accessibilityRole="button"
                        class="qty-btn"
                        (press)="decrementar(item.producto.id)"
                      >
                        <ng-icon name="lucideMinus" [size]="14" color="#1a1b21" />
                      </pressable>
                      <text class="qty-val">{{ item.cantidad }}</text>
                      <pressable
                        accessibilityRole="button"
                        class="qty-btn"
                        (press)="incrementar(item.producto.id)"
                      >
                        <ng-icon name="lucidePlus" [size]="14" color="#1a1b21" />
                      </pressable>
                    </view>
                  </view>
                }

                <view class="totals-box">
                  <view class="total-line">
                    <text class="muted">Subtotal</text>
                    <text class="total-num">{{ formatCop(totales().subtotal) }}</text>
                  </view>
                  <view class="total-line">
                    <text class="muted">IVA</text>
                    <text class="total-num">{{ formatCop(totales().totalIva) }}</text>
                  </view>
                  <view class="total-line total-line--main">
                    <text class="total-main-label">Total a pagar</text>
                    <text class="total-main-val">{{ formatCop(totales().totalPagado) }}</text>
                  </view>
                </view>
              }
            </view>

            <view class="card">
              <text class="card-title">Datos de facturación</text>

              <pressable
                accessibilityRole="button"
                class="picker-btn"
                (press)="showClientPicker.set(true)"
              >
                <view class="picker-copy">
                  <text class="picker-label">Cliente</text>
                  <text class="picker-val">
                    {{ selectedCliente()?.nombre ?? 'Seleccionar cliente' }}
                  </text>
                </view>
                <ng-icon name="lucideChevronRight" [size]="16" color="#757780" />
              </pressable>

              <pressable
                accessibilityRole="button"
                class="picker-btn"
                (press)="showEmployeePicker.set(true)"
              >
                <view class="picker-copy">
                  <text class="picker-label">Vendedor / Empleado</text>
                  <text class="picker-val">
                    {{ selectedEmpleado()?.nombre ?? 'Seleccionar empleado' }}
                  </text>
                </view>
                <ng-icon name="lucideChevronRight" [size]="16" color="#757780" />
              </pressable>

              <text class="picker-label">Método de pago</text>
              <scroll-view [horizontal]="true" contentContainerClass="chips-row">
                @for (m of metodosPago; track m) {
                  <pressable
                    accessibilityRole="button"
                    class="chip"
                    [class.chip--active]="selectedMetodo() === m"
                    (press)="selectedMetodo.set(m)"
                  >
                    <text class="chip-text" [class.chip-text--active]="selectedMetodo() === m">
                      {{ m }}
                    </text>
                  </pressable>
                }
              </scroll-view>

              <pressable
                accessibilityRole="button"
                class="primary-btn"
                [disabled]="submittingSale() || carrito().length === 0"
                (press)="registrarVenta()"
              >
                @if (submittingSale()) {
                  <activity-indicator size="small" color="#ffffff" />
                  <text class="primary-btn-text">Registrando venta...</text>
                } @else {
                  <ng-icon name="lucideReceipt" [size]="18" color="#ffffff" />
                  <text class="primary-btn-text">
                    Confirmar venta · {{ formatCop(totales().totalPagado) }}
                  </text>
                }
              </pressable>
            </view>

            <view class="card">
              <text class="card-title">Agregar prendas</text>
              <view class="search-box">
                <ng-icon name="lucideSearch" [size]="16" color="#757780" />
                <text-input
                  class="search-input"
                  placeholder="Buscar prenda o SKU..."
                  placeholderTextColor="#757780"
                  [value]="searchCatalog()"
                  (changeText)="searchCatalog.set($event)"
                />
              </view>

              @if (loading() && productos().length === 0) {
                <activity-indicator size="small" color="#2653b5" />
              } @else {
                @for (prod of productosDisponibles().slice(0, 20); track prod.id) {
                  <view class="catalog-row">
                    <view class="catalog-info">
                      <text class="item-name">{{ prod.nombre }}</text>
                      <text class="item-sub">
                        {{ prod.sku }} · Talla {{ prod.talla }} · Stock {{ prod.stock }}
                      </text>
                    </view>
                    <text class="catalog-price">{{ formatCop(prod.precioFinal) }}</text>
                    <pressable
                      accessibilityRole="button"
                      class="plus-btn"
                      (press)="agregarAlCarrito(prod)"
                    >
                      <ng-icon name="lucidePlus" [size]="16" color="#ffffff" />
                    </pressable>
                  </view>
                }
              }
            </view>
          </view>
        </scroll-view>
      } @else {
        <scroll-view class="scroll" keyboardShouldPersistTaps="handled">
          <refresh-control [refreshing]="refreshing()" (refresh)="cargarTodo(true)" />
          <view class="container">
            <view class="search-box">
              <ng-icon name="lucideSearch" [size]="16" color="#757780" />
              <text-input
                class="search-input"
                placeholder="Buscar factura, cliente o vendedor..."
                placeholderTextColor="#757780"
                [value]="histSearch()"
                (changeText)="histSearch.set($event)"
              />
            </view>

            <scroll-view [horizontal]="true" contentContainerClass="chips-row">
              @for (est of estadoOptions; track est.value) {
                <pressable
                  accessibilityRole="button"
                  class="chip"
                  [class.chip--active]="filtroEstado() === est.value"
                  (press)="filtroEstado.set(est.value)"
                >
                  <text class="chip-text" [class.chip-text--active]="filtroEstado() === est.value">
                    {{ est.label }}
                  </text>
                </pressable>
              }
            </scroll-view>

            @if (ventasFiltradas().length === 0) {
              <view class="card">
                <text class="muted">No hay ventas para mostrar.</text>
              </view>
            } @else {
              @for (v of ventasFiltradas().slice(0, 40); track v.id) {
                <pressable
                  accessibilityRole="button"
                  class="sale-card"
                  (press)="selectedVenta.set(v)"
                >
                  <view class="sale-top">
                    <text class="item-name">{{ v.numeroFactura }}</text>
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
                  <text class="item-sub">{{ v.clienteNombre }} · {{ v.metodoPago }}</text>
                  <view class="sale-bottom">
                    <text class="item-sub">{{ formatShortDate(v.fechaVenta) }}</text>
                    <text class="sale-total">{{ formatCop(v.totalPagado) }}</text>
                  </view>
                </pressable>
              }
            }
          </view>
        </scroll-view>
      }

      <modal
        [visible]="showClientPicker()"
        animationType="slide"
        [transparent]="true"
        (requestClose)="showClientPicker.set(false)"
      >
        <view class="modal-backdrop">
          <view class="modal-card">
            <view class="modal-header">
              <text class="modal-title">Seleccionar cliente</text>
              <pressable accessibilityRole="button" (press)="showClientPicker.set(false)">
                <ng-icon name="lucideX" [size]="20" color="#44464f" />
              </pressable>
            </view>
            <scroll-view class="modal-scroll">
              <view class="picker-list">
                @for (c of clientes(); track c.id) {
                  <pressable
                    accessibilityRole="button"
                    class="picker-option"
                    [class.picker-option--active]="selectedClienteId() === c.id"
                    (press)="selectCliente(c.id)"
                  >
                    <text class="item-name">{{ c.nombre }}</text>
                    <text class="item-sub">Doc: {{ c.n_documento }}</text>
                  </pressable>
                }
              </view>
            </scroll-view>
          </view>
        </view>
      </modal>

      <modal
        [visible]="showEmployeePicker()"
        animationType="slide"
        [transparent]="true"
        (requestClose)="showEmployeePicker.set(false)"
      >
        <view class="modal-backdrop">
          <view class="modal-card">
            <view class="modal-header">
              <text class="modal-title">Seleccionar empleado</text>
              <pressable accessibilityRole="button" (press)="showEmployeePicker.set(false)">
                <ng-icon name="lucideX" [size]="20" color="#44464f" />
              </pressable>
            </view>
            <scroll-view class="modal-scroll">
              <view class="picker-list">
                @for (e of empleados(); track e.id) {
                  <pressable
                    accessibilityRole="button"
                    class="picker-option"
                    [class.picker-option--active]="selectedEmpleadoId() === e.id"
                    (press)="selectEmpleado(e.id)"
                  >
                    <text class="item-name">{{ e.nombre }}</text>
                    <text class="item-sub">{{ e.cargo }}</text>
                  </pressable>
                }
              </view>
            </scroll-view>
          </view>
        </view>
      </modal>

      <modal
        [visible]="selectedVenta() !== null"
        animationType="slide"
        [transparent]="true"
        (requestClose)="selectedVenta.set(null)"
      >
        @if (selectedVenta(); as v) {
          <view class="modal-backdrop">
            <view class="modal-card">
              <view class="modal-header">
                <text class="modal-title">Factura {{ v.numeroFactura }}</text>
                <pressable accessibilityRole="button" (press)="selectedVenta.set(null)">
                  <ng-icon name="lucideX" [size]="20" color="#44464f" />
                </pressable>
              </view>
              <scroll-view class="modal-scroll">
                <view class="detail-grid">
                  <text class="item-sub">Cliente: {{ v.clienteNombre }}</text>
                  <text class="item-sub">Vendedor: {{ v.empleadoNombre }}</text>
                  <text class="item-sub">
                    Fecha: {{ formatShortDate(v.fechaVenta) }} · {{ v.metodoPago }}
                  </text>

                  @for (d of v.detalles; track d.id) {
                    <view class="detail-line">
                      <view class="catalog-info">
                        <text class="item-name">{{ d.productoNombre }}</text>
                        <text class="item-sub">
                          {{ d.cantidad }} x {{ formatCop(d.precioUnitario) }}
                        </text>
                      </view>
                      <text class="total-num">{{ formatCop(d.subtotal + d.valorIva) }}</text>
                    </view>
                  }

                  <view class="totals-box">
                    <view class="total-line">
                      <text class="muted">Subtotal</text>
                      <text class="total-num">{{ formatCop(v.subtotal) }}</text>
                    </view>
                    <view class="total-line">
                      <text class="muted">IVA</text>
                      <text class="total-num">{{ formatCop(v.totalIva) }}</text>
                    </view>
                    <view class="total-line total-line--main">
                      <text class="total-main-label">Total</text>
                      <text class="total-main-val">{{ formatCop(v.totalPagado) }}</text>
                    </view>
                  </view>

                  @if (isAdmin() && v.estado === 'COMPLETADA') {
                    <pressable
                      accessibilityRole="button"
                      class="void-btn"
                      [disabled]="annulling()"
                      (press)="anularVenta(v)"
                    >
                      <text class="void-btn-text">
                        {{ annulling() ? 'Anulando...' : 'Anular venta' }}
                      </text>
                    </pressable>
                  }
                </view>
              </scroll-view>
            </view>
          </view>
        }
      </modal>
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
    .header-bar {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      padding: 14px 16px 10px 16px;
      gap: 10px;
    }
    .page-title {
      font-size: 22px;
      font-weight: 700;
      color: var(--md-sys-color-on-surface);
    }
    .segmented {
      flex-direction: row;
      background-color: var(--md-sys-color-surface-container-high);
      border-radius: 18px;
      padding: 3px;
      gap: 4px;
    }
    .seg-btn {
      padding: 6px 12px;
      border-radius: 15px;
    }
    .seg-btn--active {
      background-color: var(--md-sys-color-primary);
    }
    .seg-text {
      font-size: 12px;
      font-weight: 700;
      color: var(--md-sys-color-on-surface-variant);
    }
    .seg-text--active {
      color: var(--md-sys-color-on-primary);
    }
    .scroll {
      flex: 1;
    }
    .container {
      padding: 8px 16px 32px 16px;
      gap: 14px;
    }
    .card {
      background-color: var(--md-sys-color-surface-container-low);
      border-radius: 20px;
      padding: 16px;
      border-width: 1px;
      border-color: var(--md-sys-color-outline-variant);
      gap: 10px;
    }
    .section-row {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
    }
    .card-title {
      font-size: 16px;
      font-weight: 700;
      color: var(--md-sys-color-on-surface);
    }
    .clear-link {
      font-size: 12px;
      font-weight: 700;
      color: var(--md-sys-color-error);
    }
    .muted {
      font-size: 13px;
      color: var(--md-sys-color-on-surface-variant);
    }
    .cart-row {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding-top: 8px;
      border-top-width: 1px;
      border-top-color: var(--md-sys-color-outline-variant);
    }
    .cart-info {
      flex: 1;
      gap: 2px;
    }
    .item-name {
      font-size: 14px;
      font-weight: 700;
      color: var(--md-sys-color-on-surface);
    }
    .item-sub {
      font-size: 12px;
      color: var(--md-sys-color-on-surface-variant);
    }
    .qty-controls {
      flex-direction: row;
      align-items: center;
      gap: 8px;
    }
    .qty-btn {
      width: 30px;
      height: 30px;
      border-radius: 15px;
      background-color: var(--md-sys-color-surface-container-high);
      align-items: center;
      justify-content: center;
    }
    .qty-val {
      font-size: 14px;
      font-weight: 700;
      color: var(--md-sys-color-on-surface);
      min-width: 20px;
      text-align: center;
    }
    .totals-box {
      padding-top: 10px;
      border-top-width: 1px;
      border-top-color: var(--md-sys-color-outline-variant);
      gap: 4px;
    }
    .total-line {
      flex-direction: row;
      justify-content: space-between;
    }
    .total-line--main {
      margin-top: 4px;
      padding-top: 6px;
      border-top-width: 1px;
      border-top-color: var(--md-sys-color-outline-variant);
    }
    .total-num {
      font-size: 13px;
      font-weight: 600;
      color: var(--md-sys-color-on-surface);
    }
    .total-main-label {
      font-size: 15px;
      font-weight: 700;
      color: var(--md-sys-color-on-surface);
    }
    .total-main-val {
      font-size: 17px;
      font-weight: 700;
      color: var(--md-sys-color-primary);
    }
    .picker-btn {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      border-radius: 14px;
      border-width: 1px;
      border-color: var(--md-sys-color-outline-variant);
      background-color: var(--md-sys-color-surface-container-lowest);
      padding: 10px 12px;
    }
    .picker-copy {
      flex: 1;
      gap: 2px;
    }
    .picker-label {
      font-size: 11px;
      font-weight: 600;
      color: var(--md-sys-color-on-surface-variant);
    }
    .picker-val {
      font-size: 14px;
      font-weight: 600;
      color: var(--md-sys-color-on-surface);
    }
    .chips-row {
      gap: 8px;
      padding: 2px 0;
    }
    .chip {
      padding: 7px 12px;
      border-radius: 999px;
      border-width: 1px;
      border-color: var(--md-sys-color-outline-variant);
      background-color: var(--md-sys-color-surface-container-lowest);
    }
    .chip--active {
      border-color: var(--md-sys-color-primary);
      background-color: var(--md-sys-color-primary-container);
    }
    .chip-text {
      font-size: 12px;
      font-weight: 600;
      color: var(--md-sys-color-on-surface-variant);
    }
    .chip-text--active {
      color: var(--md-sys-color-on-primary-container);
    }
    .primary-btn {
      flex-direction: row;
      align-items: center;
      justify-content: center;
      gap: 8px;
      min-height: 48px;
      border-radius: 24px;
      background-color: var(--md-sys-color-primary);
      padding: 12px 16px;
      margin-top: 4px;
    }
    .primary-btn-text {
      font-size: 14px;
      font-weight: 700;
      color: var(--md-sys-color-on-primary);
    }
    .search-box {
      flex-direction: row;
      align-items: center;
      gap: 8px;
      min-height: 42px;
      border-radius: 12px;
      border-width: 1px;
      border-color: var(--md-sys-color-outline-variant);
      background-color: var(--md-sys-color-surface-container-lowest);
      padding: 0 12px;
    }
    .search-input {
      flex: 1;
      font-size: 14px;
      color: var(--md-sys-color-on-surface);
      padding: 8px 0;
    }
    .catalog-row {
      flex-direction: row;
      align-items: center;
      gap: 10px;
      padding-top: 10px;
      border-top-width: 1px;
      border-top-color: var(--md-sys-color-outline-variant);
    }
    .catalog-info {
      flex: 1;
      gap: 2px;
    }
    .catalog-price {
      font-size: 13px;
      font-weight: 700;
      color: var(--md-sys-color-on-surface);
    }
    .plus-btn {
      width: 34px;
      height: 34px;
      border-radius: 17px;
      background-color: var(--md-sys-color-primary);
      align-items: center;
      justify-content: center;
    }
    .sale-card {
      background-color: var(--md-sys-color-surface-container-low);
      border-radius: 18px;
      padding: 14px;
      border-width: 1px;
      border-color: var(--md-sys-color-outline-variant);
      gap: 6px;
    }
    .sale-top {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
    }
    .sale-bottom {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      margin-top: 2px;
    }
    .sale-total {
      font-size: 15px;
      font-weight: 700;
      color: var(--md-sys-color-primary);
    }
    .status-pill {
      padding: 3px 9px;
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
    .modal-backdrop {
      flex: 1;
      justify-content: flex-end;
      background-color: rgba(17, 19, 26, 0.55);
    }
    .modal-card {
      max-height: 82%;
      background-color: var(--md-sys-color-surface);
      border-top-left-radius: 24px;
      border-top-right-radius: 24px;
      padding: 18px 16px 24px 16px;
      gap: 12px;
    }
    .modal-header {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
    }
    .modal-title {
      font-size: 18px;
      font-weight: 700;
      color: var(--md-sys-color-on-surface);
    }
    .modal-scroll {
      max-height: 440px;
    }
    .picker-list {
      gap: 8px;
      padding-bottom: 12px;
    }
    .picker-option {
      padding: 12px;
      border-radius: 14px;
      border-width: 1px;
      border-color: var(--md-sys-color-outline-variant);
      background-color: var(--md-sys-color-surface-container-low);
      gap: 2px;
    }
    .picker-option--active {
      border-color: var(--md-sys-color-primary);
      background-color: var(--md-sys-color-primary-container);
    }
    .detail-grid {
      gap: 10px;
      padding-bottom: 16px;
    }
    .detail-line {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      padding-top: 8px;
      border-top-width: 1px;
      border-top-color: var(--md-sys-color-outline-variant);
    }
    .void-btn {
      min-height: 44px;
      border-radius: 22px;
      background-color: var(--md-sys-color-error);
      align-items: center;
      justify-content: center;
      margin-top: 6px;
    }
    .void-btn-text {
      font-size: 14px;
      font-weight: 700;
      color: var(--md-sys-color-on-error);
    }
  `,
})
export class VentasPage implements OnInit {
  private readonly ventaRepo = inject(VentaRepository);
  private readonly productoRepo = inject(ProductoRepository);
  private readonly clienteRepo = inject(ClienteRepository);
  private readonly empleadoRepo = inject(EmpleadoRepository);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);

  protected readonly formatCop = formatCop;
  protected readonly formatShortDate = formatShortDate;

  protected readonly activeTab = signal<VentasTab>('pos');
  protected readonly loading = signal(false);
  protected readonly refreshing = signal(false);
  protected readonly submittingSale = signal(false);
  protected readonly annulling = signal(false);

  protected readonly ventas = signal<VentaDto[]>([]);
  protected readonly productos = signal<ProductoDto[]>([]);
  protected readonly clientes = signal<ClienteDto[]>([]);
  protected readonly empleados = signal<EmpleadoDto[]>([]);

  protected readonly searchCatalog = signal('');
  protected readonly histSearch = signal('');
  protected readonly filtroEstado = signal<EstadoVenta | ''>('');

  protected readonly selectedClienteId = signal<number | null>(null);
  protected readonly selectedEmpleadoId = signal<number | null>(null);
  protected readonly selectedMetodo = signal<MetodoPago>('EFECTIVO');
  protected readonly carrito = signal<CarritoItem[]>([]);

  protected readonly showClientPicker = signal(false);
  protected readonly showEmployeePicker = signal(false);
  protected readonly selectedVenta = signal<VentaDto | null>(null);

  protected readonly canSell = computed(() => this.auth.hasAnyRole(['ADMIN', 'VENDEDOR']));
  protected readonly isAdmin = computed(() => this.auth.hasAnyRole(['ADMIN']));

  protected readonly metodosPago: readonly MetodoPago[] = [
    'EFECTIVO',
    'NEQUI',
    'TARJETA',
    'TRANSFERENCIA',
    'DAVIPLATA',
  ];

  protected readonly estadoOptions: readonly { value: EstadoVenta | ''; label: string }[] = [
    { value: '', label: 'Todas' },
    { value: 'COMPLETADA', label: 'Completadas' },
    { value: 'ANULADA', label: 'Anuladas' },
  ];

  protected readonly selectedCliente = computed(
    () => this.clientes().find((c) => c.id === this.selectedClienteId()) ?? null
  );

  protected readonly selectedEmpleado = computed(
    () => this.empleados().find((e) => e.id === this.selectedEmpleadoId()) ?? null
  );

  protected readonly productosDisponibles = computed(() => {
    const q = this.searchCatalog().trim().toLowerCase();
    return this.productos().filter(
      (p) =>
        p.activo &&
        p.stock > 0 &&
        (!q ||
          p.nombre.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.tipo.toLowerCase().includes(q))
    );
  });

  protected readonly ventasFiltradas = computed(() => {
    const q = this.histSearch().trim().toLowerCase();
    const estado = this.filtroEstado();
    return this.ventas().filter((v) => {
      if (estado && v.estado !== estado) return false;
      if (
        q &&
        !(
          v.numeroFactura.toLowerCase().includes(q) ||
          v.clienteNombre.toLowerCase().includes(q) ||
          v.empleadoNombre.toLowerCase().includes(q)
        )
      ) {
        return false;
      }
      return true;
    });
  });

  protected readonly unidadesCarrito = computed(() =>
    this.carrito().reduce((acc, item) => acc + item.cantidad, 0)
  );

  protected readonly totales = computed(() => {
    let subtotal = 0;
    let totalIva = 0;
    for (const item of this.carrito()) {
      const lineaBase = Math.round(item.producto.precio * item.cantidad * 100) / 100;
      const lineaIva = Math.round(lineaBase * item.producto.pIva * 100) / 100;
      subtotal += lineaBase;
      totalIva += lineaIva;
    }
    return { subtotal, totalIva, totalPagado: subtotal + totalIva };
  });

  ngOnInit(): void {
    if (this.canSell()) {
      this.cargarTodo(false);
    }
  }

  protected cargarTodo(isRefresh: boolean): void {
    if (isRefresh) {
      this.refreshing.set(true);
    } else {
      this.loading.set(true);
    }

    this.ventaRepo.listar().subscribe({
      next: (list) => {
        this.ventas.set(list);
        this.loading.set(false);
        this.refreshing.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.refreshing.set(false);
        this.toast.show(extractApiError(err, 'No se pudo cargar el historial'), 'error');
      },
    });

    this.productoRepo.listar().subscribe({
      next: (list) => this.productos.set(list),
      error: () => undefined,
    });

    this.clienteRepo.listar().subscribe({
      next: (list) => {
        this.clientes.set(list);
        if (!this.selectedClienteId() && list.length > 0) {
          this.selectedClienteId.set(list[0].id);
        }
      },
      error: () => undefined,
    });

    this.empleadoRepo.listar().subscribe({
      next: (list) => {
        this.empleados.set(list);
        if (!this.selectedEmpleadoId()) {
          const userEmpId = this.auth.user()?.empleadoId ?? null;
          const match = userEmpId ? list.find((e) => e.id === userEmpId) : list[0];
          if (match) {
            this.selectedEmpleadoId.set(match.id);
          }
        }
      },
      error: () => undefined,
    });
  }

  protected agregarAlCarrito(prod: ProductoDto): void {
    this.carrito.update((items) => {
      const existing = items.find((i) => i.producto.id === prod.id);
      if (existing) {
        if (existing.cantidad >= prod.stock) {
          this.toast.show(`Stock máximo alcanzado (${prod.stock} uds)`, 'info');
          return items;
        }
        return items.map((i) =>
          i.producto.id === prod.id ? { ...i, cantidad: i.cantidad + 1 } : i
        );
      }
      return [...items, { producto: prod, cantidad: 1 }];
    });
  }

  protected incrementar(productoId: number): void {
    this.carrito.update((items) =>
      items.map((item) => {
        if (item.producto.id !== productoId) return item;
        if (item.cantidad >= item.producto.stock) {
          this.toast.show(`Stock máximo: ${item.producto.stock}`, 'info');
          return item;
        }
        return { ...item, cantidad: item.cantidad + 1 };
      })
    );
  }

  protected decrementar(productoId: number): void {
    this.carrito.update((items) =>
      items
        .map((item) =>
          item.producto.id === productoId ? { ...item, cantidad: item.cantidad - 1 } : item
        )
        .filter((item) => item.cantidad > 0)
    );
  }

  protected selectCliente(id: number): void {
    this.selectedClienteId.set(id);
    this.showClientPicker.set(false);
  }

  protected selectEmpleado(id: number): void {
    this.selectedEmpleadoId.set(id);
    this.showEmployeePicker.set(false);
  }

  protected registrarVenta(): void {
    const clienteId = this.selectedClienteId();
    const empleadoId = this.selectedEmpleadoId();
    const items = this.carrito();
    if (items.length === 0 || this.submittingSale()) return;
    if (!clienteId || !empleadoId) {
      this.toast.show('Selecciona cliente y vendedor antes de confirmar', 'error');
      return;
    }

    this.submittingSale.set(true);
    this.ventaRepo
      .crear({
        id_cliente: clienteId,
        id_empleado: empleadoId,
        metodo_pago: this.selectedMetodo(),
        detalles: items.map((i) => ({ id_producto: i.producto.id, cantidad: i.cantidad })),
      })
      .subscribe({
        next: (created) => {
          this.submittingSale.set(false);
          this.carrito.set([]);
          this.toast.show(`Factura ${created.numeroFactura} registrada`, 'success');
          this.cargarTodo(false);
        },
        error: (err) => {
          this.submittingSale.set(false);
          this.toast.show(extractApiError(err, 'No se pudo registrar la venta'), 'error');
        },
      });
  }

  protected anularVenta(venta: VentaDto): void {
    if (this.annulling()) return;
    this.annulling.set(true);
    this.ventaRepo.anular(venta.id).subscribe({
      next: (updated) => {
        this.annulling.set(false);
        this.selectedVenta.set(updated);
        this.ventas.update((list) => list.map((v) => (v.id === updated.id ? updated : v)));
        this.toast.show(`Factura ${updated.numeroFactura} anulada`, 'info');
        this.productoRepo.listar().subscribe({
          next: (list) => this.productos.set(list),
          error: () => undefined,
        });
      },
      error: (err) => {
        this.annulling.set(false);
        this.toast.show(extractApiError(err, 'No se pudo anular la factura'), 'error');
      },
    });
  }
}
