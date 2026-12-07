import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnInit,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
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
import { extractApiError, formatCop } from '../../core/utils/format.utils';
import { M3Paginator } from '../../shared/ui/m3-paginator/m3-paginator';

export interface CarritoItem {
  producto: ProductoDto;
  cantidad: number;
}

type VentasTab = 'pos' | 'historial';

interface PaymentOption {
  id: MetodoPago;
  label: string;
  icon: string;
}

@Component({
  selector: 'app-ventas',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, DatePipe, M3Paginator],
  templateUrl: './ventas.html',
  styleUrl: './ventas.css',
})
export class Ventas implements OnInit {
  private readonly ventaRepo = inject(VentaRepository);
  private readonly productoRepo = inject(ProductoRepository);
  private readonly clienteRepo = inject(ClienteRepository);
  private readonly empleadoRepo = inject(EmpleadoRepository);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);

  private readonly detailDialog = viewChild<ElementRef<HTMLDialogElement>>('detailDialog');
  private readonly anularDialog = viewChild<ElementRef<HTMLDialogElement>>('anularDialog');

  protected readonly activeView = signal<VentasTab>('pos');

  protected readonly ventas = signal<VentaDto[]>([]);
  protected readonly productos = signal<ProductoDto[]>([]);
  protected readonly clientes = signal<ClienteDto[]>([]);
  protected readonly empleados = signal<EmpleadoDto[]>([]);

  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly submittingSale = signal(false);
  protected readonly downloadingId = signal<number | null>(null);

  protected readonly searchCatalog = signal('');
  protected readonly filtroTipoPos = signal('');
  protected readonly catalogPage = signal(1);
  protected readonly catalogPageSize = 8;

  protected readonly clienteQuery = signal('');
  protected readonly histSearch = signal('');
  protected readonly filtroEstado = signal<EstadoVenta | ''>('');
  protected readonly histPage = signal(1);
  protected readonly histPageSize = signal(10);

  protected readonly selectedClienteId = signal<number | null>(null);
  protected readonly selectedEmpleadoId = signal<number | null>(null);
  protected readonly selectedMetodoPago = signal<MetodoPago>('EFECTIVO');
  protected readonly carrito = signal<CarritoItem[]>([]);

  protected readonly selectedVenta = signal<VentaDto | null>(null);
  protected readonly ventaToAnular = signal<VentaDto | null>(null);

  protected readonly isAdmin = computed(() => this.auth.hasAnyRole(['ADMIN']));
  protected readonly formatCop = formatCop;

  protected readonly metodosPago: readonly PaymentOption[] = [
    { id: 'EFECTIVO', label: 'Efectivo', icon: 'payments' },
    { id: 'NEQUI', label: 'Nequi', icon: 'smartphone' },
    { id: 'TARJETA', label: 'Tarjeta', icon: 'credit_card' },
    { id: 'TRANSFERENCIA', label: 'Transf.', icon: 'account_balance' },
    { id: 'DAVIPLATA', label: 'Daviplata', icon: 'qr_code_2' },
  ];

  protected readonly tiposCatalogo = computed(() => {
    const tipos = new Set(
      this.productos()
        .filter((p) => p.activo && p.stock > 0 && p.tipo)
        .map((p) => p.tipo)
    );
    return Array.from(tipos).sort();
  });

  protected readonly productosCatalogo = computed(() => {
    const q = this.searchCatalog().trim().toLowerCase();
    const tipo = this.filtroTipoPos().trim().toLowerCase();
    return this.productos().filter(
      (p) =>
        p.activo &&
        p.stock > 0 &&
        (!tipo || p.tipo.toLowerCase() === tipo) &&
        (!q ||
          p.nombre.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.tipo.toLowerCase().includes(q))
    );
  });

  protected readonly productosCatalogoPaginados = computed(() => {
    const total = this.productosCatalogo().length;
    const totalPages = Math.max(1, Math.ceil(total / this.catalogPageSize));
    const current = Math.min(this.catalogPage(), totalPages);
    const start = (current - 1) * this.catalogPageSize;
    return this.productosCatalogo().slice(start, start + this.catalogPageSize);
  });

  protected readonly clientesFiltrados = computed(() => {
    const q = this.clienteQuery().trim().toLowerCase();
    const all = this.clientes();
    if (!q) {
      return all.slice(0, 40);
    }
    return all
      .filter(
        (c) =>
          c.nombre.toLowerCase().includes(q) ||
          String(c.n_documento).includes(q)
      )
      .slice(0, 40);
  });

  protected readonly ventasFiltradas = computed(() => {
    const q = this.histSearch().trim().toLowerCase();
    return this.ventas().filter(
      (v) =>
        !q ||
        v.numeroFactura.toLowerCase().includes(q) ||
        v.clienteNombre.toLowerCase().includes(q) ||
        v.empleadoNombre.toLowerCase().includes(q)
    );
  });

  protected readonly ventasPaginadas = computed(() => {
    const size = this.histPageSize();
    const totalPages = Math.max(1, Math.ceil(this.ventasFiltradas().length / size));
    const current = Math.min(this.histPage(), totalPages);
    const start = (current - 1) * size;
    return this.ventasFiltradas().slice(start, start + size);
  });

  protected readonly unidadesCarrito = computed(() =>
    this.carrito().reduce((acc, item) => acc + item.cantidad, 0)
  );

  protected readonly totalesCarrito = computed(() => {
    let subtotal = 0;
    let totalIva = 0;
    for (const item of this.carrito()) {
      const lineaBase = Math.round(item.producto.precio * item.cantidad * 100) / 100;
      const lineaIva = Math.round(lineaBase * item.producto.pIva * 100) / 100;
      subtotal += lineaBase;
      totalIva += lineaIva;
    }
    return {
      subtotal,
      totalIva,
      totalPagado: subtotal + totalIva,
    };
  });

  ngOnInit(): void {
    this.cargarTodo();
  }

  protected setSearchCatalog(value: string): void {
    this.searchCatalog.set(value);
    this.catalogPage.set(1);
  }

  protected setFiltroTipoPos(tipo: string): void {
    this.filtroTipoPos.set(tipo);
    this.catalogPage.set(1);
  }

  protected setClienteQuery(value: string): void {
    this.clienteQuery.set(value);
    const matches = this.clientesFiltrados();
    if (matches.length > 0 && !matches.some((c) => c.id === this.selectedClienteId())) {
      this.selectedClienteId.set(matches[0].id);
    }
  }

  protected setHistSearch(value: string): void {
    this.histSearch.set(value);
    this.histPage.set(1);
  }

  protected onHistPageSizeChange(size: number): void {
    this.histPageSize.set(size);
    this.histPage.set(1);
  }

  protected cargarTodo(): void {
    this.loading.set(true);
    this.error.set(null);

    this.ventaRepo.listar({ estado: this.filtroEstado() }).subscribe({
      next: (list) => {
        this.ventas.set(list);
        this.histPage.set(1);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(extractApiError(err, 'No se pudo cargar el historial de ventas'));
        this.loading.set(false);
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
        if (!this.selectedEmpleadoId() && list.length > 0) {
          const ownId = this.auth.user()?.empleadoId;
          const match = ownId ? list.find((e) => e.id === ownId) : undefined;
          this.selectedEmpleadoId.set(match ? match.id : list[0].id);
        }
      },
      error: () => undefined,
    });
  }

  protected cantidadEnCarrito(productoId: number): number {
    return this.carrito().find((i) => i.producto.id === productoId)?.cantidad ?? 0;
  }

  protected agregarAlCarrito(producto: ProductoDto): void {
    const items = this.carrito();
    const existing = items.find((i) => i.producto.id === producto.id);
    if (existing) {
      if (existing.cantidad >= producto.stock) {
        this.toast.show(`Stock máximo alcanzado para ${producto.nombre}`, 'error');
        return;
      }
      this.carrito.set(
        items.map((i) =>
          i.producto.id === producto.id ? { ...i, cantidad: i.cantidad + 1 } : i
        )
      );
    } else {
      this.carrito.set([...items, { producto, cantidad: 1 }]);
    }
  }

  protected cambiarCantidad(productoId: number, delta: number): void {
    this.carrito.update((items) =>
      items
        .map((item) => {
          if (item.producto.id !== productoId) return item;
          const nextQty = item.cantidad + delta;
          if (nextQty <= 0) return null;
          return { ...item, cantidad: Math.min(nextQty, item.producto.stock) };
        })
        .filter((x): x is CarritoItem => x !== null)
    );
  }

  protected quitarDelCarrito(productoId: number): void {
    this.carrito.update((items) => items.filter((i) => i.producto.id !== productoId));
  }

  protected vaciarCarrito(): void {
    this.carrito.set([]);
  }

  protected registrarVenta(): void {
    const clienteId = this.selectedClienteId();
    const empleadoId = this.selectedEmpleadoId();
    const items = this.carrito();

    if (!clienteId || !empleadoId || items.length === 0 || this.submittingSale()) {
      this.toast.show('Selecciona cliente, vendedor y al menos una prenda.', 'error');
      return;
    }

    this.submittingSale.set(true);
    this.ventaRepo
      .crear({
        id_cliente: clienteId,
        id_empleado: empleadoId,
        metodo_pago: this.selectedMetodoPago(),
        detalles: items.map((i) => ({
          id_producto: i.producto.id,
          cantidad: i.cantidad,
        })),
      })
      .subscribe({
        next: (venta) => {
          this.submittingSale.set(false);
          this.carrito.set([]);
          this.toast.show(`Venta ${venta.numeroFactura} registrada`, 'success');
          this.cargarTodo();
        },
        error: (err) => {
          this.submittingSale.set(false);
          this.toast.show(extractApiError(err, 'No se pudo registrar la venta'), 'error');
        },
      });
  }

  protected verDetalle(venta: VentaDto): void {
    this.selectedVenta.set(venta);
    this.openNativeDialog(this.detailDialog()?.nativeElement);
  }

  protected cerrarDetalle(): void {
    this.closeNativeDialog(this.detailDialog()?.nativeElement);
    this.selectedVenta.set(null);
  }

  protected confirmarAnular(venta: VentaDto): void {
    this.ventaToAnular.set(venta);
    this.openNativeDialog(this.anularDialog()?.nativeElement);
  }

  protected cerrarAnular(): void {
    this.closeNativeDialog(this.anularDialog()?.nativeElement);
    this.ventaToAnular.set(null);
  }

  protected ejecutarAnular(): void {
    const target = this.ventaToAnular();
    if (!target || this.submittingSale()) return;
    this.submittingSale.set(true);
    this.ventaRepo.anular(target.id).subscribe({
      next: () => {
        this.submittingSale.set(false);
        this.cerrarAnular();
        this.toast.show(`Venta ${target.numeroFactura} anulada y stock restaurado`, 'success');
        this.cargarTodo();
      },
      error: (err) => {
        this.submittingSale.set(false);
        this.toast.show(extractApiError(err, 'No se pudo anular la venta'), 'error');
      },
    });
  }

  protected descargarPdf(venta: VentaDto): void {
    if (this.downloadingId() === venta.id) return;
    this.downloadingId.set(venta.id);
    this.ventaRepo.descargarFacturaPdf(venta.id).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${venta.numeroFactura}.pdf`;
        a.click();
        URL.revokeObjectURL(url);
        this.downloadingId.set(null);
      },
      error: (err) => {
        this.toast.show(extractApiError(err, 'No se pudo generar la factura PDF'), 'error');
        this.downloadingId.set(null);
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
}
