import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
} from '@ng-native/components';
import { NgIcon } from '@ng-native/icons';
import { NativeHeader, NativeNavigation, TabSafeAreaView } from '@ng-native/router';
import { AuthService } from '../../core/auth/auth.service';
import { ApiConfigService } from '../../core/config/api-config.service';
import {
  ProductoDto,
  ProductoRepository,
  ProveedorDto,
  ProveedorRepository,
} from '../../core/repositories/catalogo.repository';
import { ToastService } from '../../core/ui/toast.service';
import { extractApiError, formatCop } from '../../core/utils/format.utils';

type StockFilter = '' | 'DISPONIBLE' | 'BAJO' | 'AGOTADO';

@Component({
  selector: 'app-productos',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ActivityIndicator,
    Image,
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
        <view class="header-copy">
          <text class="page-title">Catálogo de Prendas</text>
          <text class="page-sub">{{ productosFiltrados().length }} referencias</text>
        </view>
        @if (canEditCatalog()) {
          <pressable accessibilityRole="button" class="add-btn" (press)="openCreateModal()">
            <ng-icon name="lucidePlus" [size]="16" color="#ffffff" />
            <text class="add-btn-text">Nuevo</text>
          </pressable>
        }
      </view>

      <view class="search-wrap">
        <view class="search-box">
          <ng-icon name="lucideSearch" [size]="16" color="#757780" />
          <text-input
            class="search-input"
            placeholder="Buscar prenda, SKU, color..."
            placeholderTextColor="#757780"
            [value]="filtroTexto()"
            (changeText)="filtroTexto.set($event)"
          />
          @if (filtroTexto()) {
            <pressable accessibilityRole="button" (press)="filtroTexto.set('')">
              <ng-icon name="lucideX" [size]="16" color="#757780" />
            </pressable>
          }
        </view>
      </view>

      <scroll-view [horizontal]="true" class="chips-scroll" contentContainerClass="chips-row">
        <pressable
          accessibilityRole="button"
          class="chip"
          [class.chip--active]="filtroStock() === '' && filtroTipo() === ''"
          (press)="resetFilters()"
        >
          <text
            class="chip-text"
            [class.chip-text--active]="filtroStock() === '' && filtroTipo() === ''"
          >
            Todos
          </text>
        </pressable>
        <pressable
          accessibilityRole="button"
          class="chip"
          [class.chip--active]="filtroStock() === 'BAJO'"
          (press)="toggleStockFilter('BAJO')"
        >
          <text class="chip-text" [class.chip-text--active]="filtroStock() === 'BAJO'">
            Stock bajo
          </text>
        </pressable>
        <pressable
          accessibilityRole="button"
          class="chip"
          [class.chip--active]="filtroStock() === 'AGOTADO'"
          (press)="toggleStockFilter('AGOTADO')"
        >
          <text class="chip-text" [class.chip-text--active]="filtroStock() === 'AGOTADO'">
            Agotado
          </text>
        </pressable>
        @for (tipo of tiposDisponibles(); track tipo) {
          <pressable
            accessibilityRole="button"
            class="chip"
            [class.chip--active]="filtroTipo() === tipo"
            (press)="toggleTipoFilter(tipo)"
          >
            <text class="chip-text" [class.chip-text--active]="filtroTipo() === tipo">
              {{ tipo }}
            </text>
          </pressable>
        }
      </scroll-view>

      <scroll-view class="list-scroll">
        <refresh-control [refreshing]="refreshing()" (refresh)="cargarDatos(true)" />
        <view class="list-container">
          @if (loading() && productos().length === 0) {
            <view class="center-box">
              <activity-indicator size="large" color="#2653b5" />
              <text class="muted">Cargando prendas...</text>
            </view>
          } @else if (error()) {
            <view class="error-card">
              <text class="error-text">{{ error() }}</text>
              <pressable accessibilityRole="button" class="retry-btn" (press)="cargarDatos(false)">
                <text class="retry-text">Reintentar</text>
              </pressable>
            </view>
          } @else if (productosFiltrados().length === 0) {
            <view class="center-box">
              <text class="muted">No hay prendas que coincidan con el filtro.</text>
            </view>
          } @else {
            @for (prod of productosFiltrados(); track prod.id) {
              <pressable
                accessibilityRole="button"
                class="prod-card"
                (press)="openDetail(prod.id)"
              >
                @if (resolveImg(prod.imagenUrl); as imgUri) {
                  <image class="prod-thumb" [source]="{ uri: imgUri }" resizeMode="cover" />
                } @else {
                  <view class="prod-thumb-fallback">
                    <ng-icon name="lucidePackage" [size]="22" color="#2653b5" />
                  </view>
                }

                <view class="prod-body">
                  <view class="prod-title-row">
                    <text class="prod-name" [numberOfLines]="1">{{ prod.nombre }}</text>
                    <text class="prod-price">{{ formatCop(prod.precioFinal) }}</text>
                  </view>

                  <text class="prod-sku">{{ prod.sku }} · {{ prod.tipo }}</text>

                  <view class="prod-meta-row">
                    <view class="meta-pill">
                      <text class="meta-pill-text">Talla {{ prod.talla }}</text>
                    </view>
                    <view class="meta-pill">
                      <text class="meta-pill-text">{{ prod.color }}</text>
                    </view>
                    <view
                      class="stock-pill"
                      [class.stock-pill--low]="prod.stock > 0 && prod.stockBajo"
                      [class.stock-pill--out]="prod.stock === 0"
                    >
                      <text
                        class="stock-pill-text"
                        [class.stock-pill-text--low]="prod.stock > 0 && prod.stockBajo"
                        [class.stock-pill-text--out]="prod.stock === 0"
                      >
                        {{
                          prod.stock === 0
                            ? 'Agotado'
                            : prod.stockBajo
                              ? 'Bajo: ' + prod.stock
                              : 'Stock: ' + prod.stock
                        }}
                      </text>
                    </view>
                  </view>
                </view>
              </pressable>
            }
          }
        </view>
      </scroll-view>

      <modal
        [visible]="showCreateModal()"
        animationType="slide"
        [transparent]="true"
        (requestClose)="closeCreateModal()"
      >
        <view class="modal-backdrop">
          <view class="modal-card">
            <view class="modal-header">
              <text class="modal-title">Nueva prenda</text>
              <pressable accessibilityRole="button" (press)="closeCreateModal()">
                <ng-icon name="lucideX" [size]="20" color="#44464f" />
              </pressable>
            </view>

            <scroll-view class="modal-scroll" keyboardShouldPersistTaps="handled">
              <view class="form-grid">
                @if (formError()) {
                  <view class="error-card">
                    <text class="error-text">{{ formError() }}</text>
                  </view>
                }

                <view class="field">
                  <text class="label">Nombre *</text>
                  <text-input
                    class="input"
                    placeholder="Camisa Oxford Slim"
                    placeholderTextColor="#757780"
                    [value]="formNombre()"
                    (changeText)="formNombre.set($event)"
                  />
                </view>

                <view class="row-2">
                  <view class="field flex-1">
                    <text class="label">Tipo *</text>
                    <text-input
                      class="input"
                      placeholder="Camisa"
                      placeholderTextColor="#757780"
                      [value]="formTipo()"
                      (changeText)="formTipo.set($event)"
                    />
                  </view>
                  <view class="field flex-1">
                    <text class="label">Talla *</text>
                    <text-input
                      class="input"
                      placeholder="M"
                      placeholderTextColor="#757780"
                      [value]="formTalla()"
                      (changeText)="formTalla.set($event)"
                    />
                  </view>
                </view>

                <view class="row-2">
                  <view class="field flex-1">
                    <text class="label">Color *</text>
                    <text-input
                      class="input"
                      placeholder="Azul"
                      placeholderTextColor="#757780"
                      [value]="formColor()"
                      (changeText)="formColor.set($event)"
                    />
                  </view>
                  <view class="field flex-1">
                    <text class="label">SKU (opcional)</text>
                    <text-input
                      class="input"
                      placeholder="Auto"
                      placeholderTextColor="#757780"
                      [value]="formSku()"
                      (changeText)="formSku.set($event)"
                    />
                  </view>
                </view>

                <view class="row-2">
                  <view class="field flex-1">
                    <text class="label">Precio base *</text>
                    <text-input
                      class="input"
                      keyboardType="decimal-pad"
                      placeholder="65000"
                      placeholderTextColor="#757780"
                      [value]="formPrecio()"
                      (changeText)="formPrecio.set($event)"
                    />
                  </view>
                  <view class="field flex-1">
                    <text class="label">IVA (0 a 1) *</text>
                    <text-input
                      class="input"
                      keyboardType="decimal-pad"
                      placeholder="0.19"
                      placeholderTextColor="#757780"
                      [value]="formIva()"
                      (changeText)="formIva.set($event)"
                    />
                  </view>
                </view>

                <view class="row-2">
                  <view class="field flex-1">
                    <text class="label">Stock inicial *</text>
                    <text-input
                      class="input"
                      keyboardType="number-pad"
                      placeholder="20"
                      placeholderTextColor="#757780"
                      [value]="formStock()"
                      (changeText)="formStock.set($event)"
                    />
                  </view>
                  <view class="field flex-1">
                    <text class="label">Stock mínimo *</text>
                    <text-input
                      class="input"
                      keyboardType="number-pad"
                      placeholder="5"
                      placeholderTextColor="#757780"
                      [value]="formStockMin()"
                      (changeText)="formStockMin.set($event)"
                    />
                  </view>
                </view>

                @if (proveedores().length > 0) {
                  <view class="field">
                    <text class="label">Proveedor (opcional)</text>
                    <scroll-view [horizontal]="true" contentContainerClass="chips-row">
                      <pressable
                        accessibilityRole="button"
                        class="chip"
                        [class.chip--active]="formProveedorId() === null"
                        (press)="formProveedorId.set(null)"
                      >
                        <text
                          class="chip-text"
                          [class.chip-text--active]="formProveedorId() === null"
                        >
                          Sin proveedor
                        </text>
                      </pressable>
                      @for (prov of proveedores(); track prov.id) {
                        <pressable
                          accessibilityRole="button"
                          class="chip"
                          [class.chip--active]="formProveedorId() === prov.id"
                          (press)="formProveedorId.set(prov.id)"
                        >
                          <text
                            class="chip-text"
                            [class.chip-text--active]="formProveedorId() === prov.id"
                          >
                            {{ prov.nombreEmpresa }}
                          </text>
                        </pressable>
                      }
                    </scroll-view>
                  </view>
                }

                <view class="field">
                  <text class="label">Descripción</text>
                  <text-input
                    class="input input-multi"
                    [multiline]="true"
                    placeholder="Detalles de confección, tela, etc."
                    placeholderTextColor="#757780"
                    [value]="formDescripcion()"
                    (changeText)="formDescripcion.set($event)"
                  />
                </view>

                <pressable
                  accessibilityRole="button"
                  class="save-btn"
                  [disabled]="saving()"
                  (press)="createProducto()"
                >
                  @if (saving()) {
                    <activity-indicator size="small" color="#ffffff" />
                    <text class="save-btn-text">Guardando...</text>
                  } @else {
                    <text class="save-btn-text">Crear prenda</text>
                  }
                </pressable>
              </view>
            </scroll-view>
          </view>
        </view>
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
      padding: 14px 16px 8px 16px;
    }
    .header-copy {
      gap: 2px;
    }
    .page-title {
      font-size: 22px;
      font-weight: 700;
      color: var(--md-sys-color-on-surface);
    }
    .page-sub {
      font-size: 12px;
      color: var(--md-sys-color-on-surface-variant);
    }
    .add-btn {
      flex-direction: row;
      align-items: center;
      gap: 6px;
      background-color: var(--md-sys-color-primary);
      padding: 9px 14px;
      border-radius: 20px;
    }
    .add-btn-text {
      font-size: 13px;
      font-weight: 700;
      color: var(--md-sys-color-on-primary);
    }
    .search-wrap {
      padding: 4px 16px 8px 16px;
    }
    .search-box {
      flex-direction: row;
      align-items: center;
      gap: 8px;
      min-height: 44px;
      border-radius: 14px;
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
    .chips-scroll {
      max-height: 44px;
    }
    .chips-row {
      padding: 2px 16px 8px 16px;
      gap: 8px;
      align-items: center;
    }
    .chip {
      padding: 7px 12px;
      border-radius: 999px;
      border-width: 1px;
      border-color: var(--md-sys-color-outline-variant);
      background-color: var(--md-sys-color-surface-container-low);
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
    .list-scroll {
      flex: 1;
    }
    .list-container {
      padding: 8px 16px 32px 16px;
      gap: 10px;
    }
    .center-box {
      padding: 40px 16px;
      align-items: center;
      gap: 10px;
    }
    .muted {
      font-size: 13px;
      color: var(--md-sys-color-on-surface-variant);
    }
    .error-card {
      background-color: var(--md-sys-color-error-container);
      border-radius: 14px;
      padding: 12px;
      gap: 8px;
    }
    .error-text {
      font-size: 13px;
      color: var(--md-sys-color-on-error-container);
    }
    .retry-btn {
      align-self: flex-start;
      padding: 6px 12px;
      border-radius: 14px;
      background-color: var(--md-sys-color-error);
    }
    .retry-text {
      font-size: 12px;
      font-weight: 700;
      color: var(--md-sys-color-on-error);
    }
    .prod-card {
      flex-direction: row;
      align-items: center;
      gap: 12px;
      background-color: var(--md-sys-color-surface-container-low);
      border-radius: 18px;
      padding: 12px;
      border-width: 1px;
      border-color: var(--md-sys-color-outline-variant);
    }
    .prod-thumb {
      width: 60px;
      height: 60px;
      border-radius: 12px;
      background-color: var(--md-sys-color-surface-container);
    }
    .prod-thumb-fallback {
      width: 60px;
      height: 60px;
      border-radius: 12px;
      background-color: var(--md-sys-color-primary-container);
      align-items: center;
      justify-content: center;
    }
    .prod-body {
      flex: 1;
      gap: 4px;
    }
    .prod-title-row {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    .prod-name {
      flex: 1;
      font-size: 15px;
      font-weight: 700;
      color: var(--md-sys-color-on-surface);
    }
    .prod-price {
      font-size: 14px;
      font-weight: 700;
      color: var(--md-sys-color-primary);
    }
    .prod-sku {
      font-size: 12px;
      color: var(--md-sys-color-on-surface-variant);
    }
    .prod-meta-row {
      flex-direction: row;
      flex-wrap: wrap;
      gap: 6px;
      margin-top: 2px;
    }
    .meta-pill {
      padding: 2px 8px;
      border-radius: 8px;
      background-color: var(--md-sys-color-surface-container-high);
    }
    .meta-pill-text {
      font-size: 11px;
      font-weight: 600;
      color: var(--md-sys-color-on-surface-variant);
    }
    .stock-pill {
      padding: 2px 8px;
      border-radius: 8px;
      background-color: var(--md-sys-color-success-container);
    }
    .stock-pill--low {
      background-color: var(--md-sys-color-warning-container);
    }
    .stock-pill--out {
      background-color: var(--md-sys-color-error-container);
    }
    .stock-pill-text {
      font-size: 11px;
      font-weight: 700;
      color: var(--md-sys-color-on-success-container);
    }
    .stock-pill-text--low {
      color: var(--md-sys-color-on-warning-container);
    }
    .stock-pill-text--out {
      color: var(--md-sys-color-on-error-container);
    }
    .modal-backdrop {
      flex: 1;
      justify-content: flex-end;
      background-color: rgba(17, 19, 26, 0.55);
    }
    .modal-card {
      max-height: 88%;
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
      max-height: 520px;
    }
    .form-grid {
      gap: 12px;
      padding-bottom: 16px;
    }
    .row-2 {
      flex-direction: row;
      gap: 10px;
    }
    .flex-1 {
      flex: 1;
    }
    .field {
      gap: 4px;
    }
    .label {
      font-size: 12px;
      font-weight: 600;
      color: var(--md-sys-color-on-surface-variant);
    }
    .input {
      min-height: 44px;
      border-radius: 12px;
      border-width: 1px;
      border-color: var(--md-sys-color-outline);
      background-color: var(--md-sys-color-surface-container-lowest);
      padding: 8px 12px;
      font-size: 14px;
      color: var(--md-sys-color-on-surface);
    }
    .input-multi {
      min-height: 74px;
      text-align-vertical: top;
    }
    .save-btn {
      flex-direction: row;
      align-items: center;
      justify-content: center;
      gap: 8px;
      min-height: 48px;
      border-radius: 24px;
      background-color: var(--md-sys-color-primary);
      margin-top: 6px;
    }
    .save-btn-text {
      font-size: 15px;
      font-weight: 700;
      color: var(--md-sys-color-on-primary);
    }
  `,
})
export class ProductosPage implements OnInit {
  private readonly productoRepo = inject(ProductoRepository);
  private readonly proveedorRepo = inject(ProveedorRepository);
  private readonly auth = inject(AuthService);
  private readonly apiConfig = inject(ApiConfigService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly nativeNav = inject(NativeNavigation, { optional: true });

  protected readonly productos = signal<ProductoDto[]>([]);
  protected readonly proveedores = signal<ProveedorDto[]>([]);
  protected readonly loading = signal(true);
  protected readonly refreshing = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly filtroTexto = signal('');
  protected readonly filtroTipo = signal('');
  protected readonly filtroStock = signal<StockFilter>('');

  protected readonly showCreateModal = signal(false);
  protected readonly saving = signal(false);
  protected readonly formError = signal<string | null>(null);

  protected readonly formNombre = signal('');
  protected readonly formTipo = signal('');
  protected readonly formTalla = signal('M');
  protected readonly formColor = signal('');
  protected readonly formSku = signal('');
  protected readonly formPrecio = signal('');
  protected readonly formIva = signal('0.19');
  protected readonly formStock = signal('10');
  protected readonly formStockMin = signal('5');
  protected readonly formProveedorId = signal<number | null>(null);
  protected readonly formDescripcion = signal('');

  protected readonly canEditCatalog = computed(() =>
    this.auth.hasAnyRole(['ADMIN', 'ALMACEN', 'VENDEDOR'])
  );
  protected readonly formatCop = formatCop;

  protected readonly tiposDisponibles = computed(() => {
    const set = new Set(this.productos().map((p) => p.tipo).filter(Boolean));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  });

  protected readonly productosFiltrados = computed(() => {
    const q = this.filtroTexto().trim().toLowerCase();
    const tipo = this.filtroTipo().trim().toLowerCase();
    const stockFilter = this.filtroStock();

    return this.productos().filter((p) => {
      if (tipo && p.tipo.toLowerCase() !== tipo) return false;
      if (stockFilter === 'AGOTADO' && p.stock !== 0) return false;
      if (stockFilter === 'BAJO' && !p.stockBajo) return false;
      if (
        q &&
        !(
          p.nombre.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.color.toLowerCase().includes(q) ||
          p.tipo.toLowerCase().includes(q)
        )
      ) {
        return false;
      }
      return true;
    });
  });

  ngOnInit(): void {
    this.cargarDatos(false);
  }

  protected resolveImg(url: string | null): string | null {
    return this.apiConfig.resolveImageUrl(url);
  }

  protected cargarDatos(isRefresh: boolean): void {
    if (isRefresh) {
      this.refreshing.set(true);
    } else {
      this.loading.set(true);
    }
    this.error.set(null);

    this.productoRepo.listar().subscribe({
      next: (list) => {
        this.productos.set(list);
        this.loading.set(false);
        this.refreshing.set(false);
      },
      error: (err) => {
        this.error.set(extractApiError(err, 'No se pudo cargar el catálogo'));
        this.loading.set(false);
        this.refreshing.set(false);
      },
    });

    this.proveedorRepo.listar().subscribe({
      next: (list) => this.proveedores.set(list),
      error: () => undefined,
    });
  }

  protected resetFilters(): void {
    this.filtroStock.set('');
    this.filtroTipo.set('');
  }

  protected toggleStockFilter(filter: StockFilter): void {
    this.filtroStock.set(this.filtroStock() === filter ? '' : filter);
  }

  protected toggleTipoFilter(tipo: string): void {
    this.filtroTipo.set(this.filtroTipo() === tipo ? '' : tipo);
  }

  protected openDetail(id: number): void {
    if (this.nativeNav) {
      void this.nativeNav.push(['/producto', id]);
    } else {
      void this.router.navigate(['/producto', id]);
    }
  }

  protected openCreateModal(): void {
    this.formError.set(null);
    this.formNombre.set('');
    this.formTipo.set('');
    this.formTalla.set('M');
    this.formColor.set('');
    this.formSku.set('');
    this.formPrecio.set('');
    this.formIva.set('0.19');
    this.formStock.set('10');
    this.formStockMin.set('5');
    this.formProveedorId.set(null);
    this.formDescripcion.set('');
    this.showCreateModal.set(true);
  }

  protected closeCreateModal(): void {
    this.showCreateModal.set(false);
  }

  protected createProducto(): void {
    if (this.saving()) return;
    const nombre = this.formNombre().trim();
    const tipo = this.formTipo().trim();
    const talla = this.formTalla().trim();
    const color = this.formColor().trim();
    const precio = Number(this.formPrecio());
    const pIva = Number(this.formIva());
    const stock = Number.parseInt(this.formStock(), 10);
    const stockMinimo = Number.parseInt(this.formStockMin(), 10);

    if (!nombre || !tipo || !talla || !color) {
      this.formError.set('Nombre, tipo, talla y color son obligatorios.');
      return;
    }
    if (!Number.isFinite(precio) || precio <= 0) {
      this.formError.set('El precio base debe ser mayor a 0.');
      return;
    }
    if (!Number.isFinite(pIva) || pIva < 0 || pIva > 1) {
      this.formError.set('El IVA debe estar entre 0 y 1 (ej. 0.19).');
      return;
    }
    if (!Number.isFinite(stock) || stock < 0 || !Number.isFinite(stockMinimo) || stockMinimo < 0) {
      this.formError.set('El stock y stock mínimo deben ser enteros mayores o iguales a 0.');
      return;
    }

    this.saving.set(true);
    this.formError.set(null);

    this.productoRepo
      .crear({
        sku: this.formSku().trim() || null,
        nombre,
        color,
        descripcion: this.formDescripcion().trim() || null,
        precio,
        pIva,
        stock,
        stockMinimo,
        tipo,
        talla,
        idProveedor: this.formProveedorId(),
      })
      .subscribe({
        next: (created) => {
          this.saving.set(false);
          this.showCreateModal.set(false);
          this.productos.update((list) => [created, ...list]);
          this.toast.show(`Prenda "${created.nombre}" creada`, 'success');
        },
        error: (err) => {
          this.saving.set(false);
          this.formError.set(extractApiError(err, 'No se pudo crear la prenda'));
        },
      });
  }
}
