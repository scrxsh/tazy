import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
  PLATFORM_ID,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  ProductoDto,
  ProductoPayload,
  ProductoRepository,
  ProveedorDto,
  ProveedorRepository,
} from '../../core/repositories/catalogo.repository';
import { AuthService } from '../../core/auth/auth.service';
import { ToastService } from '../../core/ui/toast.service';
import { extractApiError, formatCop } from '../../core/utils/format.utils';
import { M3Paginator } from '../../shared/ui/m3-paginator/m3-paginator';

const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const MAX_FILE_BYTES = 5 * 1024 * 1024;
type ProductosViewMode = 'cards' | 'table';
type StockFilter = '' | 'DISPONIBLE' | 'BAJO' | 'AGOTADO';
type SortOption = 'nombre-asc' | 'precio-asc' | 'precio-desc' | 'stock-asc' | 'stock-desc';

@Component({
  selector: 'app-productos',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, FormsModule, M3Paginator],
  templateUrl: './productos.html',
  styleUrl: './productos.css',
})
export class Productos implements OnInit, OnDestroy {
  private readonly fb = inject(FormBuilder);
  private readonly productoRepo = inject(ProductoRepository);
  private readonly proveedorRepo = inject(ProveedorRepository);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly platformId = inject(PLATFORM_ID);

  private readonly formDialog = viewChild<ElementRef<HTMLDialogElement>>('formDialog');
  private readonly deleteDialog = viewChild<ElementRef<HTMLDialogElement>>('deleteDialog');
  private readonly barcodeDialog = viewChild<ElementRef<HTMLDialogElement>>('barcodeDialog');
  private readonly searchInput = viewChild<ElementRef<HTMLInputElement>>('searchInput');

  protected readonly productos = signal<ProductoDto[]>([]);
  protected readonly proveedores = signal<ProveedorDto[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly saving = signal(false);

  protected readonly viewMode = signal<ProductosViewMode>('cards');
  protected readonly filtroTexto = signal('');
  protected readonly filtroTipo = signal('');
  protected readonly filtroTalla = signal('');
  protected readonly filtroColor = signal('');
  protected readonly filtroProveedor = signal('');
  protected readonly filtroEstadoStock = signal<StockFilter>('');
  protected readonly precioMin = signal('');
  protected readonly precioMax = signal('');
  protected readonly ordenarPor = signal<SortOption>('nombre-asc');
  protected readonly page = signal(1);
  protected readonly pageSize = signal(9);

  protected readonly editingProduct = signal<ProductoDto | null>(null);
  protected readonly productToDelete = signal<ProductoDto | null>(null);
  protected readonly selectedFile = signal<File | null>(null);
  protected readonly previewUrl = signal<string | null>(null);
  protected readonly fileError = signal<string | null>(null);

  protected readonly canEditCatalog = computed(() =>
    this.auth.hasAnyRole(['ADMIN', 'ALMACEN', 'VENDEDOR'])
  );
  protected readonly soloStockBajo = computed(() => this.filtroEstadoStock() === 'BAJO');
  protected readonly formatCop = formatCop;

  protected readonly tiposDisponibles = computed(() => {
    const set = new Set(this.productos().map((p) => p.tipo).filter(Boolean));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  });

  protected readonly tallasDisponibles = computed(() => {
    const set = new Set(this.productos().map((p) => p.talla).filter(Boolean));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  });

  protected readonly coloresDisponibles = computed(() => {
    const set = new Set(this.productos().map((p) => p.color).filter(Boolean));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  });

  protected readonly activeFiltersCount = computed(() => {
    let count = 0;
    if (this.filtroTexto().trim()) count++;
    if (this.filtroTipo()) count++;
    if (this.filtroTalla()) count++;
    if (this.filtroColor()) count++;
    if (this.filtroProveedor()) count++;
    if (this.filtroEstadoStock()) count++;
    if (this.precioMin().trim()) count++;
    if (this.precioMax().trim()) count++;
    return count;
  });

  protected readonly productosFiltrados = computed(() => {
    const q = this.filtroTexto().trim().toLowerCase();
    const tipo = this.filtroTipo().trim().toLowerCase();
    const talla = this.filtroTalla().trim().toLowerCase();
    const color = this.filtroColor().trim().toLowerCase();
    const proveedor = this.filtroProveedor();
    const estadoStock = this.filtroEstadoStock();
    const minPrice = this.parseOptionalNumber(this.precioMin());
    const maxPrice = this.parseOptionalNumber(this.precioMax());
    const sortBy = this.ordenarPor();

    const filtered = this.productos().filter((p) => {
      if (tipo && p.tipo.toLowerCase() !== tipo) return false;
      if (talla && p.talla.toLowerCase() !== talla) return false;
      if (color && p.color.toLowerCase() !== color) return false;
      if (proveedor === 'SIN_PROVEEDOR' && p.idProveedor !== null) return false;
      if (proveedor && proveedor !== 'SIN_PROVEEDOR' && String(p.idProveedor ?? '') !== proveedor) {
        return false;
      }
      if (estadoStock === 'AGOTADO' && p.stock !== 0) return false;
      if (estadoStock === 'BAJO' && !p.stockBajo) return false;
      if (estadoStock === 'DISPONIBLE' && (p.stock <= 0 || p.stockBajo)) return false;
      if (minPrice !== null && p.precioFinal < minPrice) return false;
      if (maxPrice !== null && p.precioFinal > maxPrice) return false;
      if (
        q &&
        !(
          p.nombre.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.color.toLowerCase().includes(q) ||
          p.tipo.toLowerCase().includes(q) ||
          (p.nombreProveedor ?? '').toLowerCase().includes(q)
        )
      ) {
        return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      switch (sortBy) {
        case 'precio-asc':
          return a.precioFinal - b.precioFinal;
        case 'precio-desc':
          return b.precioFinal - a.precioFinal;
        case 'stock-asc':
          return a.stock - b.stock;
        case 'stock-desc':
          return b.stock - a.stock;
        default:
          return a.nombre.localeCompare(b.nombre, 'es', { numeric: true });
      }
    });
  });

  protected readonly productosPaginados = computed(() => {
    const size = this.pageSize();
    const totalPages = Math.max(1, Math.ceil(this.productosFiltrados().length / size));
    const current = Math.min(this.page(), totalPages);
    const start = (current - 1) * size;
    return this.productosFiltrados().slice(start, start + size);
  });

  protected readonly form = this.fb.nonNullable.group({
    sku: ['', [Validators.maxLength(40)]],
    nombre: ['', [Validators.required, Validators.maxLength(100)]],
    color: ['', [Validators.required, Validators.maxLength(45)]],
    descripcion: ['', [Validators.maxLength(400)]],
    precio: [0, [Validators.required, Validators.min(1)]],
    pIva: [0.19, [Validators.required, Validators.min(0), Validators.max(1)]],
    stock: [0, [Validators.required, Validators.min(0)]],
    stockMinimo: [5, [Validators.required, Validators.min(0)]],
    tipo: ['', [Validators.required, Validators.maxLength(40)]],
    talla: ['M', [Validators.required, Validators.maxLength(10)]],
    idProveedor: [''],
  });

  private objectUrlToRevoke: string | null = null;

  ngOnInit(): void {
    this.cargarDatos();
  }

  ngOnDestroy(): void {
    this.revokeObjectUrl();
  }

  protected cargarDatos(): void {
    this.loading.set(true);
    this.error.set(null);
    this.productoRepo.listar().subscribe({
      next: (data) => {
        this.productos.set(data);
        this.page.set(1);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(extractApiError(err, 'No se pudo cargar el catálogo de productos'));
        this.loading.set(false);
      },
    });

    this.proveedorRepo.listar().subscribe({
      next: (list) => this.proveedores.set(list),
      error: () => undefined,
    });
  }

  protected setFiltroTexto(value: string): void {
    this.filtroTexto.set(value);
    this.page.set(1);
  }

  protected setFiltroTipo(value: string): void {
    this.filtroTipo.set(value);
    this.page.set(1);
  }

  protected setFiltroTalla(value: string): void {
    this.filtroTalla.set(value);
    this.page.set(1);
  }

  protected setFiltroColor(value: string): void {
    this.filtroColor.set(value);
    this.page.set(1);
  }

  protected setFiltroProveedor(value: string): void {
    this.filtroProveedor.set(value);
    this.page.set(1);
  }

  protected setFiltroEstadoStock(value: StockFilter): void {
    this.filtroEstadoStock.set(value);
    this.page.set(1);
  }

  protected setPrecioMin(value: string): void {
    this.precioMin.set(value);
    this.page.set(1);
  }

  protected setPrecioMax(value: string): void {
    this.precioMax.set(value);
    this.page.set(1);
  }

  protected setOrdenarPor(value: SortOption): void {
    this.ordenarPor.set(value);
    this.page.set(1);
  }

  protected limpiarFiltros(): void {
    this.filtroTexto.set('');
    this.filtroTipo.set('');
    this.filtroTalla.set('');
    this.filtroColor.set('');
    this.filtroProveedor.set('');
    this.filtroEstadoStock.set('');
    this.precioMin.set('');
    this.precioMax.set('');
    this.ordenarPor.set('nombre-asc');
    this.page.set(1);
  }

  protected onPageSizeChange(size: number): void {
    this.pageSize.set(size);
    this.page.set(1);
  }

  protected toggleStockBajo(): void {
    this.filtroEstadoStock.update((cur) => (cur === 'BAJO' ? '' : 'BAJO'));
    this.page.set(1);
  }

  protected abrirEscaner(): void {
    this.openNativeDialog(this.barcodeDialog()?.nativeElement);
  }

  protected cerrarEscaner(): void {
    this.closeNativeDialog(this.barcodeDialog()?.nativeElement);
  }

  protected enfocarBusquedaDesdeEscaner(): void {
    this.cerrarEscaner();
    this.searchInput()?.nativeElement.focus();
  }

  protected onBarcodeBackdropClick(event: MouseEvent): void {
    const dialog = this.barcodeDialog()?.nativeElement;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype || event.target !== dialog) {
      return;
    }
    const rect = dialog.getBoundingClientRect();
    const inside =
      rect.top <= event.clientY &&
      event.clientY <= rect.bottom &&
      rect.left <= event.clientX &&
      event.clientX <= rect.right;
    if (!inside) {
      this.cerrarEscaner();
    }
  }

  protected showFieldError(
    controlName: 'nombre' | 'tipo' | 'talla' | 'color' | 'precio' | 'stock' | 'stockMinimo'
  ): boolean {
    const ctrl = this.form.controls[controlName];
    return ctrl.invalid && (ctrl.touched || ctrl.dirty);
  }

  protected precioFinalEstimado(): number {
    const precio = Number(this.form.controls.precio.value) || 0;
    const iva = Number(this.form.controls.pIva.value) || 0;
    return Math.round(precio * (1 + iva) * 100) / 100;
  }

  protected abrirCrear(): void {
    this.editingProduct.set(null);
    this.resetFileState();
    this.form.reset({
      sku: '',
      nombre: '',
      color: '',
      descripcion: '',
      precio: 0,
      pIva: 0.19,
      stock: 0,
      stockMinimo: 5,
      tipo: '',
      talla: 'M',
      idProveedor: '',
    });
    this.openNativeDialog(this.formDialog()?.nativeElement);
  }

  protected abrirEditar(producto: ProductoDto): void {
    this.editingProduct.set(producto);
    this.resetFileState();
    this.previewUrl.set(producto.imagenUrl);
    this.form.reset({
      sku: producto.sku,
      nombre: producto.nombre,
      color: producto.color,
      descripcion: producto.descripcion ?? '',
      precio: producto.precio,
      pIva: producto.pIva,
      stock: producto.stock,
      stockMinimo: producto.stockMinimo,
      tipo: producto.tipo,
      talla: producto.talla,
      idProveedor: producto.idProveedor ? String(producto.idProveedor) : '',
    });
    this.openNativeDialog(this.formDialog()?.nativeElement);
  }

  protected cerrarFormulario(): void {
    this.closeNativeDialog(this.formDialog()?.nativeElement);
    this.resetFileState();
  }

  protected onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    this.fileError.set(null);

    if (!file) {
      this.selectedFile.set(null);
      return;
    }
    if (!ALLOWED_IMAGE_TYPES.includes(file.type.toLowerCase())) {
      this.fileError.set('Formato inválido. Solo se permiten imágenes PNG, JPEG o WebP.');
      input.value = '';
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      this.fileError.set('La imagen supera el máximo de 5 MB.');
      input.value = '';
      return;
    }

    this.selectedFile.set(file);
    this.revokeObjectUrl();
    if (isPlatformBrowser(this.platformId)) {
      this.objectUrlToRevoke = URL.createObjectURL(file);
      this.previewUrl.set(this.objectUrlToRevoke);
    }
  }

  protected guardar(): void {
    this.form.markAllAsTouched();
    const editing = this.editingProduct();
    const file = this.selectedFile();

    if (this.form.invalid || this.fileError() || this.saving()) {
      return;
    }

    const raw = this.form.getRawValue();
    const payload: ProductoPayload = {
      sku: raw.sku.trim() || null,
      nombre: raw.nombre.trim(),
      color: raw.color.trim(),
      descripcion: raw.descripcion.trim() || null,
      precio: Number(raw.precio),
      pIva: Number(raw.pIva),
      stock: Number(raw.stock),
      stockMinimo: Number(raw.stockMinimo),
      tipo: raw.tipo.trim(),
      talla: raw.talla.trim().toUpperCase(),
      idProveedor: raw.idProveedor ? Number(raw.idProveedor) : null,
    };

    this.saving.set(true);
    const request$ = editing
      ? this.productoRepo.actualizar(editing.id, payload, file)
      : this.productoRepo.crear(payload, file);

    request$.subscribe({
      next: () => {
        this.saving.set(false);
        this.cerrarFormulario();
        this.toast.show(editing ? 'Producto actualizado' : 'Producto registrado', 'success');
        this.cargarDatos();
      },
      error: (err) => {
        this.saving.set(false);
        this.toast.show(extractApiError(err, 'No se pudo guardar el producto'), 'error');
      },
    });
  }

  protected confirmarEliminar(producto: ProductoDto): void {
    this.productToDelete.set(producto);
    this.openNativeDialog(this.deleteDialog()?.nativeElement);
  }

  protected cerrarDelete(): void {
    this.closeNativeDialog(this.deleteDialog()?.nativeElement);
    this.productToDelete.set(null);
  }

  protected ejecutarEliminar(): void {
    const target = this.productToDelete();
    if (!target || this.saving()) return;
    this.saving.set(true);

    this.productoRepo.eliminar(target.id).subscribe({
      next: () => {
        this.saving.set(false);
        this.cerrarDelete();
        this.toast.show(`Producto "${target.nombre}" desactivado`, 'success');
        this.cargarDatos();
      },
      error: (err) => {
        this.saving.set(false);
        this.toast.show(extractApiError(err, 'No se pudo eliminar el producto'), 'error');
      },
    });
  }

  private parseOptionalNumber(raw: string): number | null {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) ? parsed : null;
  }

  private openNativeDialog(dialog?: HTMLDialogElement): void {
    if (!dialog) return;
    if (typeof dialog.showModal === 'function') {
      dialog.showModal();
    } else {
      dialog.setAttribute('open', '');
    }
  }

  private closeNativeDialog(dialog?: HTMLDialogElement): void {
    if (!dialog) return;
    if (typeof dialog.close === 'function') {
      dialog.close();
    } else {
      dialog.removeAttribute('open');
    }
  }

  private resetFileState(): void {
    this.revokeObjectUrl();
    this.selectedFile.set(null);
    this.previewUrl.set(null);
    this.fileError.set(null);
  }

  private revokeObjectUrl(): void {
    if (this.objectUrlToRevoke && isPlatformBrowser(this.platformId)) {
      URL.revokeObjectURL(this.objectUrlToRevoke);
      this.objectUrlToRevoke = null;
    }
  }
}
