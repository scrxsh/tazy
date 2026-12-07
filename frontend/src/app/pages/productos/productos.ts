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

  protected readonly productos = signal<ProductoDto[]>([]);
  protected readonly proveedores = signal<ProveedorDto[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly saving = signal(false);

  protected readonly viewMode = signal<ProductosViewMode>('cards');
  protected readonly filtroTexto = signal('');
  protected readonly filtroTipo = signal('');
  protected readonly soloStockBajo = signal(false);
  protected readonly page = signal(1);
  protected readonly pageSize = signal(9);

  protected readonly editingProduct = signal<ProductoDto | null>(null);
  protected readonly productToDelete = signal<ProductoDto | null>(null);
  protected readonly selectedFile = signal<File | null>(null);
  protected readonly previewUrl = signal<string | null>(null);
  protected readonly fileError = signal<string | null>(null);

  protected readonly canEditCatalog = computed(() => this.auth.hasAnyRole(['ADMIN', 'ALMACEN']));
  protected readonly formatCop = formatCop;

  protected readonly tiposDisponibles = computed(() => {
    const set = new Set(this.productos().map((p) => p.tipo).filter(Boolean));
    return Array.from(set).sort();
  });

  protected readonly productosFiltrados = computed(() => {
    const q = this.filtroTexto().trim().toLowerCase();
    const tipo = this.filtroTipo().trim().toLowerCase();
    const lowOnly = this.soloStockBajo();
    return this.productos().filter(
      (p) =>
        (!lowOnly || p.stockBajo) &&
        (!tipo || p.tipo.toLowerCase() === tipo) &&
        (!q ||
          p.nombre.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.color.toLowerCase().includes(q) ||
          p.tipo.toLowerCase().includes(q))
    );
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
    this.productoRepo
      .listar({
        q: this.filtroTexto(),
        tipo: this.filtroTipo(),
        stockBajo: this.soloStockBajo(),
      })
      .subscribe({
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

  protected onPageSizeChange(size: number): void {
    this.pageSize.set(size);
    this.page.set(1);
  }

  protected toggleStockBajo(): void {
    this.soloStockBajo.update((v) => !v);
    this.page.set(1);
    this.cargarDatos();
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
