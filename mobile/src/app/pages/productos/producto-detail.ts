import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from '@ng-native/components';
import { NgIcon } from '@ng-native/icons';
import { NativeHeader, NativeNavigation, ScreenSafeAreaView } from '@ng-native/router';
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

@Component({
  selector: 'app-producto-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ActivityIndicator,
    Image,
    Modal,
    NativeHeader,
    NgIcon,
    Pressable,
    ScreenSafeAreaView,
    ScrollView,
    Text,
    TextInput,
    View,
  ],
  template: `
    <native-header [title]="producto()?.nombre ?? 'Detalle de prenda'" />
    <screen-safe-area-view class="screen">
      <scroll-view class="scroll">
        <view class="container">
          @if (loading()) {
            <view class="center-box">
              <activity-indicator size="large" color="#2653b5" />
              <text class="muted">Cargando detalle...</text>
            </view>
          } @else if (error()) {
            <view class="error-card">
              <text class="error-text">{{ error() }}</text>
              <pressable accessibilityRole="button" class="retry-btn" (press)="loadProducto()">
                <text class="retry-text">Reintentar</text>
              </pressable>
            </view>
          } @else if (producto(); as prod) {
            @if (resolveImg(prod.imagenUrl); as imgUri) {
              <image class="hero-image" [source]="{ uri: imgUri }" resizeMode="cover" />
            } @else {
              <view class="hero-fallback">
                <ng-icon name="lucidePackage" [size]="42" color="#2653b5" />
                <text class="muted">Sin imagen cargada</text>
              </view>
            }

            <view class="card">
              <view class="title-row">
                <text class="title">{{ prod.nombre }}</text>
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
                    {{ prod.stock === 0 ? 'Agotado' : prod.stock + ' uds' }}
                  </text>
                </view>
              </view>
              <text class="sku">{{ prod.sku }} · {{ prod.tipo }} · Talla {{ prod.talla }}</text>

              <view class="price-box">
                <text class="price-final">{{ formatCop(prod.precioFinal) }}</text>
                <text class="price-sub">
                  Base {{ formatCop(prod.precio) }} + IVA {{ Math.round(prod.pIva * 100) }}%
                </text>
              </view>
            </view>

            <view class="card">
              <text class="section-title">Especificaciones</text>
              <view class="spec-row">
                <text class="spec-label">Color</text>
                <text class="spec-val">{{ prod.color }}</text>
              </view>
              <view class="spec-row">
                <text class="spec-label">Stock actual / mínimo</text>
                <text class="spec-val">{{ prod.stock }} / {{ prod.stockMinimo }} uds</text>
              </view>
              <view class="spec-row">
                <text class="spec-label">Proveedor</text>
                <text class="spec-val">{{ prod.nombreProveedor ?? 'Sin asignar' }}</text>
              </view>
              @if (prod.descripcion) {
                <view class="desc-block">
                  <text class="spec-label">Descripción</text>
                  <text class="desc-text">{{ prod.descripcion }}</text>
                </view>
              }
            </view>

            @if (canEditCatalog()) {
              <view class="actions-row">
                <pressable accessibilityRole="button" class="edit-btn" (press)="openEditModal()">
                  <ng-icon name="lucidePencil" [size]="16" color="#ffffff" />
                  <text class="edit-btn-text">Editar</text>
                </pressable>
                <pressable
                  accessibilityRole="button"
                  class="delete-btn"
                  (press)="showDeleteConfirm.set(true)"
                >
                  <ng-icon name="lucideTrash2" [size]="16" color="#410002" />
                  <text class="delete-btn-text">Eliminar</text>
                </pressable>
              </view>
            }
          }
        </view>
      </scroll-view>

      <modal
        [visible]="showEditModal()"
        animationType="slide"
        [transparent]="true"
        (requestClose)="showEditModal.set(false)"
      >
        <view class="modal-backdrop">
          <view class="modal-card">
            <view class="modal-header">
              <text class="modal-title">Editar prenda</text>
              <pressable accessibilityRole="button" (press)="showEditModal.set(false)">
                <ng-icon name="lucideX" [size]="20" color="#44464f" />
              </pressable>
            </view>
            <scroll-view class="modal-scroll" keyboardShouldPersistTaps="handled">
              <view class="form-grid">
                @if (editError()) {
                  <view class="error-card">
                    <text class="error-text">{{ editError() }}</text>
                  </view>
                }

                <view class="field">
                  <text class="label">Nombre *</text>
                  <text-input
                    class="input"
                    [value]="editNombre()"
                    (changeText)="editNombre.set($event)"
                  />
                </view>

                <view class="row-2">
                  <view class="field flex-1">
                    <text class="label">Tipo *</text>
                    <text-input
                      class="input"
                      [value]="editTipo()"
                      (changeText)="editTipo.set($event)"
                    />
                  </view>
                  <view class="field flex-1">
                    <text class="label">Talla *</text>
                    <text-input
                      class="input"
                      [value]="editTalla()"
                      (changeText)="editTalla.set($event)"
                    />
                  </view>
                </view>

                <view class="row-2">
                  <view class="field flex-1">
                    <text class="label">Color *</text>
                    <text-input
                      class="input"
                      [value]="editColor()"
                      (changeText)="editColor.set($event)"
                    />
                  </view>
                  <view class="field flex-1">
                    <text class="label">SKU</text>
                    <text-input
                      class="input"
                      [value]="editSku()"
                      (changeText)="editSku.set($event)"
                    />
                  </view>
                </view>

                <view class="row-2">
                  <view class="field flex-1">
                    <text class="label">Precio base *</text>
                    <text-input
                      class="input"
                      keyboardType="decimal-pad"
                      [value]="editPrecio()"
                      (changeText)="editPrecio.set($event)"
                    />
                  </view>
                  <view class="field flex-1">
                    <text class="label">IVA (0 a 1) *</text>
                    <text-input
                      class="input"
                      keyboardType="decimal-pad"
                      [value]="editIva()"
                      (changeText)="editIva.set($event)"
                    />
                  </view>
                </view>

                <view class="row-2">
                  <view class="field flex-1">
                    <text class="label">Stock *</text>
                    <text-input
                      class="input"
                      keyboardType="number-pad"
                      [value]="editStock()"
                      (changeText)="editStock.set($event)"
                    />
                  </view>
                  <view class="field flex-1">
                    <text class="label">Stock mínimo *</text>
                    <text-input
                      class="input"
                      keyboardType="number-pad"
                      [value]="editStockMin()"
                      (changeText)="editStockMin.set($event)"
                    />
                  </view>
                </view>

                <view class="field">
                  <text class="label">Descripción</text>
                  <text-input
                    class="input input-multi"
                    [multiline]="true"
                    [value]="editDescripcion()"
                    (changeText)="editDescripcion.set($event)"
                  />
                </view>

                <pressable
                  accessibilityRole="button"
                  class="save-btn"
                  [disabled]="saving()"
                  (press)="saveEdit()"
                >
                  @if (saving()) {
                    <activity-indicator size="small" color="#ffffff" />
                    <text class="save-btn-text">Guardando...</text>
                  } @else {
                    <text class="save-btn-text">Guardar cambios</text>
                  }
                </pressable>
              </view>
            </scroll-view>
          </view>
        </view>
      </modal>

      <modal
        [visible]="showDeleteConfirm()"
        animationType="fade"
        [transparent]="true"
        (requestClose)="showDeleteConfirm.set(false)"
      >
        <view class="confirm-backdrop">
          <view class="confirm-card">
            <text class="modal-title">Eliminar prenda</text>
            <text class="muted">
              ¿Seguro que deseas desactivar "{{ producto()?.nombre }}" del catálogo?
            </text>
            <view class="actions-row">
              <pressable
                accessibilityRole="button"
                class="cancel-btn"
                (press)="showDeleteConfirm.set(false)"
              >
                <text class="cancel-text">Cancelar</text>
              </pressable>
              <pressable
                accessibilityRole="button"
                class="confirm-del-btn"
                [disabled]="deleting()"
                (press)="confirmDelete()"
              >
                <text class="confirm-del-text">
                  {{ deleting() ? 'Eliminando...' : 'Eliminar' }}
                </text>
              </pressable>
            </view>
          </view>
        </view>
      </modal>
    </screen-safe-area-view>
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
      padding: 16px 16px 36px 16px;
      gap: 14px;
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
    .hero-image {
      width: 100%;
      height: 220px;
      border-radius: 20px;
      background-color: var(--md-sys-color-surface-container);
    }
    .hero-fallback {
      width: 100%;
      height: 160px;
      border-radius: 20px;
      background-color: var(--md-sys-color-primary-container);
      align-items: center;
      justify-content: center;
      gap: 8px;
    }
    .card {
      background-color: var(--md-sys-color-surface-container-low);
      border-radius: 20px;
      padding: 16px;
      border-width: 1px;
      border-color: var(--md-sys-color-outline-variant);
      gap: 10px;
    }
    .title-row {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    .title {
      flex: 1;
      font-size: 20px;
      font-weight: 700;
      color: var(--md-sys-color-on-surface);
    }
    .sku {
      font-size: 13px;
      color: var(--md-sys-color-on-surface-variant);
    }
    .price-box {
      padding-top: 8px;
      border-top-width: 1px;
      border-top-color: var(--md-sys-color-outline-variant);
      gap: 2px;
    }
    .price-final {
      font-size: 24px;
      font-weight: 700;
      color: var(--md-sys-color-primary);
    }
    .price-sub {
      font-size: 12px;
      color: var(--md-sys-color-on-surface-variant);
    }
    .section-title {
      font-size: 15px;
      font-weight: 700;
      color: var(--md-sys-color-on-surface);
    }
    .spec-row {
      flex-direction: row;
      justify-content: space-between;
      padding-top: 8px;
      border-top-width: 1px;
      border-top-color: var(--md-sys-color-outline-variant);
    }
    .spec-label {
      font-size: 13px;
      color: var(--md-sys-color-on-surface-variant);
    }
    .spec-val {
      font-size: 13px;
      font-weight: 600;
      color: var(--md-sys-color-on-surface);
    }
    .desc-block {
      padding-top: 8px;
      border-top-width: 1px;
      border-top-color: var(--md-sys-color-outline-variant);
      gap: 4px;
    }
    .desc-text {
      font-size: 13px;
      color: var(--md-sys-color-on-surface);
    }
    .stock-pill {
      padding: 4px 10px;
      border-radius: 999px;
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
    .actions-row {
      flex-direction: row;
      gap: 10px;
    }
    .edit-btn {
      flex: 1;
      flex-direction: row;
      align-items: center;
      justify-content: center;
      gap: 8px;
      min-height: 46px;
      border-radius: 23px;
      background-color: var(--md-sys-color-primary);
    }
    .edit-btn-text {
      font-size: 14px;
      font-weight: 700;
      color: var(--md-sys-color-on-primary);
    }
    .delete-btn {
      flex: 1;
      flex-direction: row;
      align-items: center;
      justify-content: center;
      gap: 8px;
      min-height: 46px;
      border-radius: 23px;
      background-color: var(--md-sys-color-error-container);
    }
    .delete-btn-text {
      font-size: 14px;
      font-weight: 700;
      color: var(--md-sys-color-on-error-container);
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
      max-height: 500px;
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
      margin-top: 4px;
    }
    .save-btn-text {
      font-size: 15px;
      font-weight: 700;
      color: var(--md-sys-color-on-primary);
    }
    .confirm-backdrop {
      flex: 1;
      justify-content: center;
      padding: 24px;
      background-color: rgba(17, 19, 26, 0.55);
    }
    .confirm-card {
      background-color: var(--md-sys-color-surface);
      border-radius: 22px;
      padding: 20px;
      gap: 14px;
    }
    .cancel-btn {
      flex: 1;
      min-height: 44px;
      border-radius: 22px;
      border-width: 1px;
      border-color: var(--md-sys-color-outline);
      align-items: center;
      justify-content: center;
    }
    .cancel-text {
      font-size: 14px;
      font-weight: 600;
      color: var(--md-sys-color-on-surface);
    }
    .confirm-del-btn {
      flex: 1;
      min-height: 44px;
      border-radius: 22px;
      background-color: var(--md-sys-color-error);
      align-items: center;
      justify-content: center;
    }
    .confirm-del-text {
      font-size: 14px;
      font-weight: 700;
      color: var(--md-sys-color-on-error);
    }
  `,
})
export class ProductoDetailPage implements OnInit {
  readonly id = input<string>('');

  private readonly productoRepo = inject(ProductoRepository);
  private readonly proveedorRepo = inject(ProveedorRepository);
  private readonly auth = inject(AuthService);
  private readonly apiConfig = inject(ApiConfigService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly nativeNav = inject(NativeNavigation, { optional: true });

  protected readonly Math = Math;
  protected readonly formatCop = formatCop;

  protected readonly producto = signal<ProductoDto | null>(null);
  protected readonly proveedores = signal<ProveedorDto[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  protected readonly showEditModal = signal(false);
  protected readonly showDeleteConfirm = signal(false);
  protected readonly saving = signal(false);
  protected readonly deleting = signal(false);
  protected readonly editError = signal<string | null>(null);

  protected readonly editNombre = signal('');
  protected readonly editTipo = signal('');
  protected readonly editTalla = signal('');
  protected readonly editColor = signal('');
  protected readonly editSku = signal('');
  protected readonly editPrecio = signal('');
  protected readonly editIva = signal('');
  protected readonly editStock = signal('');
  protected readonly editStockMin = signal('');
  protected readonly editDescripcion = signal('');

  protected readonly canEditCatalog = computed(() =>
    this.auth.hasAnyRole(['ADMIN', 'ALMACEN', 'VENDEDOR'])
  );

  ngOnInit(): void {
    this.loadProducto();
    this.proveedorRepo.listar().subscribe({
      next: (list) => this.proveedores.set(list),
      error: () => undefined,
    });
  }

  protected resolveImg(url: string | null): string | null {
    return this.apiConfig.resolveImageUrl(url);
  }

  protected loadProducto(): void {
    const numericId = Number(this.id());
    if (!Number.isFinite(numericId) || numericId <= 0) {
      this.error.set('ID de producto inválido.');
      this.loading.set(false);
      return;
    }

    this.loading.set(true);
    this.error.set(null);

    this.productoRepo.obtenerPorId(numericId).subscribe({
      next: (prod) => {
        this.producto.set(prod);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(extractApiError(err, 'No se pudo cargar la prenda'));
        this.loading.set(false);
      },
    });
  }

  protected openEditModal(): void {
    const p = this.producto();
    if (!p) return;
    this.editError.set(null);
    this.editNombre.set(p.nombre);
    this.editTipo.set(p.tipo);
    this.editTalla.set(p.talla);
    this.editColor.set(p.color);
    this.editSku.set(p.sku);
    this.editPrecio.set(String(p.precio));
    this.editIva.set(String(p.pIva));
    this.editStock.set(String(p.stock));
    this.editStockMin.set(String(p.stockMinimo));
    this.editDescripcion.set(p.descripcion ?? '');
    this.showEditModal.set(true);
  }

  protected saveEdit(): void {
    const current = this.producto();
    if (!current || this.saving()) return;

    const nombre = this.editNombre().trim();
    const tipo = this.editTipo().trim();
    const talla = this.editTalla().trim();
    const color = this.editColor().trim();
    const precio = Number(this.editPrecio());
    const pIva = Number(this.editIva());
    const stock = Number.parseInt(this.editStock(), 10);
    const stockMinimo = Number.parseInt(this.editStockMin(), 10);

    if (!nombre || !tipo || !talla || !color) {
      this.editError.set('Nombre, tipo, talla y color son obligatorios.');
      return;
    }
    if (!Number.isFinite(precio) || precio <= 0) {
      this.editError.set('El precio base debe ser mayor a 0.');
      return;
    }

    this.saving.set(true);
    this.editError.set(null);

    this.productoRepo
      .actualizar(current.id, {
        sku: this.editSku().trim() || current.sku,
        nombre,
        color,
        descripcion: this.editDescripcion().trim() || null,
        precio,
        pIva: Number.isFinite(pIva) ? pIva : current.pIva,
        stock: Number.isFinite(stock) ? stock : current.stock,
        stockMinimo: Number.isFinite(stockMinimo) ? stockMinimo : current.stockMinimo,
        tipo,
        talla,
        idProveedor: current.idProveedor,
      })
      .subscribe({
        next: (updated) => {
          this.producto.set(updated);
          this.saving.set(false);
          this.showEditModal.set(false);
          this.toast.show('Prenda actualizada', 'success');
        },
        error: (err) => {
          this.saving.set(false);
          this.editError.set(extractApiError(err, 'No se pudo actualizar la prenda'));
        },
      });
  }

  protected confirmDelete(): void {
    const current = this.producto();
    if (!current || this.deleting()) return;

    this.deleting.set(true);
    this.productoRepo.eliminar(current.id).subscribe({
      next: () => {
        this.deleting.set(false);
        this.showDeleteConfirm.set(false);
        this.toast.show(`Prenda "${current.nombre}" eliminada`, 'success');
        if (this.nativeNav) {
          this.nativeNav.back();
        } else {
          void this.router.navigate(['/tabs/productos']);
        }
      },
      error: (err) => {
        this.deleting.set(false);
        this.showDeleteConfirm.set(false);
        this.toast.show(extractApiError(err, 'No se pudo eliminar la prenda'), 'error');
      },
    });
  }
}
