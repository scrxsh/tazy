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
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { getDefaultRouteForRoles } from '../../common/layout/config/navigation.config';
import { AuthService } from '../../core/auth/auth.service';
import { ProductoDto, ProductoRepository } from '../../core/repositories/catalogo.repository';
import { ThemeService } from '../../core/theme/theme.service';
import { ToastService } from '../../core/ui/toast.service';
import { extractApiError, formatCop } from '../../core/utils/format.utils';
import { M3Paginator } from '../../shared/ui/m3-paginator/m3-paginator';

type StoreSort = 'featured' | 'price-asc' | 'price-desc' | 'name-asc';

export interface BagItem {
  producto: ProductoDto;
  cantidad: number;
}

@Component({
  selector: 'app-tienda',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink, M3Paginator],
  templateUrl: './tienda.html',
})
export class Tienda implements OnInit {
  private readonly productoRepo = inject(ProductoRepository);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  protected readonly theme = inject(ThemeService);

  private readonly quickViewDialog = viewChild<ElementRef<HTMLDialogElement>>('quickViewDialog');
  private readonly bagDialog = viewChild<ElementRef<HTMLDialogElement>>('bagDialog');

  protected readonly productos = signal<ProductoDto[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  // Filtros ocultos por defecto para mantener limpia la experiencia editorial
  protected readonly filtrosAbiertos = signal(false);
  protected readonly busqueda = signal('');
  protected readonly categoria = signal('');
  protected readonly talla = signal('');
  protected readonly color = signal('');
  protected readonly precioMax = signal<string>('');
  protected readonly soloDisponibles = signal(false);
  protected readonly ordenarPor = signal<StoreSort>('featured');
  protected readonly page = signal(1);
  protected readonly pageSize = signal(12);

  protected readonly selectedProduct = signal<ProductoDto | null>(null);
  protected readonly bag = signal<BagItem[]>([]);

  protected readonly user = this.auth.user;
  protected readonly isAuthenticated = this.auth.isAuthenticated;
  protected readonly isStaff = computed(() =>
    this.auth.hasAnyRole(['ADMIN', 'VENDEDOR', 'ALMACEN'])
  );
  protected readonly isCliente = computed(
    () => this.isAuthenticated() && !this.isStaff()
  );
  protected readonly staffHomeRoute = computed(() =>
    getDefaultRouteForRoles(this.auth.roles())
  );
  protected readonly formatCop = formatCop;

  protected readonly categorias = computed(() => {
    const set = new Set(
      this.productos()
        .filter((p) => p.activo && p.tipo)
        .map((p) => p.tipo.trim())
    );
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  });

  protected readonly tallasDisponibles = computed(() => {
    const set = new Set(
      this.productos()
        .filter((p) => p.activo && p.talla)
        .map((p) => p.talla.trim())
    );
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  });

  protected readonly coloresDisponibles = computed(() => {
    const set = new Set(
      this.productos()
        .filter((p) => p.activo && p.color)
        .map((p) => p.color.trim())
    );
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  });

  protected readonly activeFiltersCount = computed(() => {
    let count = 0;
    if (this.busqueda().trim()) count++;
    if (this.categoria()) count++;
    if (this.talla()) count++;
    if (this.color()) count++;
    if (this.precioMax().trim()) count++;
    if (this.soloDisponibles()) count++;
    return count;
  });

  protected readonly productosFiltrados = computed(() => {
    const q = this.busqueda().trim().toLowerCase();
    const cat = this.categoria().trim().toLowerCase();
    const sz = this.talla().trim().toLowerCase();
    const col = this.color().trim().toLowerCase();
    const maxP = this.precioMax().trim() ? Number(this.precioMax()) : null;
    const onlyInStock = this.soloDisponibles();
    const sortBy = this.ordenarPor();

    const filtered = this.productos().filter((p) => {
      if (!p.activo) return false;
      if (onlyInStock && p.stock <= 0) return false;
      if (cat && p.tipo.toLowerCase() !== cat) return false;
      if (sz && p.talla.toLowerCase() !== sz) return false;
      if (col && p.color.toLowerCase() !== col) return false;
      if (maxP !== null && Number.isFinite(maxP) && p.precioFinal > maxP) return false;
      if (
        q &&
        !(
          p.nombre.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.tipo.toLowerCase().includes(q) ||
          p.color.toLowerCase().includes(q)
        )
      ) {
        return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      switch (sortBy) {
        case 'price-asc':
          return a.precioFinal - b.precioFinal;
        case 'price-desc':
          return b.precioFinal - a.precioFinal;
        case 'name-asc':
          return a.nombre.localeCompare(b.nombre, 'es', { numeric: true });
        default:
          return (b.stock > 0 ? 1 : 0) - (a.stock > 0 ? 1 : 0) || b.id - a.id;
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

  protected readonly bagCount = computed(() =>
    this.bag().reduce((acc, item) => acc + item.cantidad, 0)
  );

  protected readonly bagTotals = computed(() => {
    let subtotal = 0;
    let totalIva = 0;
    for (const item of this.bag()) {
      const base = Math.round(item.producto.precio * item.cantidad * 100) / 100;
      const iva = Math.round(base * item.producto.pIva * 100) / 100;
      subtotal += base;
      totalIva += iva;
    }
    return {
      subtotal,
      totalIva,
      total: subtotal + totalIva,
    };
  });

  ngOnInit(): void {
    this.cargarCatalogo();
  }

  protected cargarCatalogo(): void {
    this.loading.set(true);
    this.error.set(null);
    this.productoRepo.listar().subscribe({
      next: (data) => {
        this.productos.set(data.filter((p) => p.activo));
        this.page.set(1);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(extractApiError(err, 'No se pudo cargar el catálogo de la tienda'));
        this.loading.set(false);
      },
    });
  }

  protected setCategoria(cat: string): void {
    this.categoria.set(cat);
    this.page.set(1);
  }

  protected setBusqueda(value: string): void {
    this.busqueda.set(value);
    this.page.set(1);
  }

  protected setTalla(value: string): void {
    this.talla.set(value);
    this.page.set(1);
  }

  protected setColor(value: string): void {
    this.color.set(value);
    this.page.set(1);
  }

  protected setPrecioMax(value: string): void {
    this.precioMax.set(value);
    this.page.set(1);
  }

  protected toggleSoloDisponibles(): void {
    this.soloDisponibles.update((v) => !v);
    this.page.set(1);
  }

  protected limpiarFiltros(): void {
    this.busqueda.set('');
    this.categoria.set('');
    this.talla.set('');
    this.color.set('');
    this.precioMax.set('');
    this.soloDisponibles.set(false);
    this.ordenarPor.set('featured');
    this.page.set(1);
  }

  protected onPageSizeChange(size: number): void {
    this.pageSize.set(size);
    this.page.set(1);
  }

  protected abrirVistaRapida(producto: ProductoDto): void {
    this.selectedProduct.set(producto);
    this.openNativeDialog(this.quickViewDialog()?.nativeElement);
  }

  protected cerrarVistaRapida(): void {
    this.closeNativeDialog(this.quickViewDialog()?.nativeElement);
    this.selectedProduct.set(null);
  }

  protected agregarALaBolsa(producto: ProductoDto): void {
    if (producto.stock <= 0) {
      this.toast.show('Prenda agotada temporalmente.', 'info');
      return;
    }
    const items = this.bag();
    const existing = items.find((i) => i.producto.id === producto.id);
    if (existing) {
      if (existing.cantidad >= producto.stock) {
        this.toast.show(`Stock máximo disponible (${producto.stock} uds).`, 'info');
        return;
      }
      this.bag.set(
        items.map((i) =>
          i.producto.id === producto.id ? { ...i, cantidad: i.cantidad + 1 } : i
        )
      );
    } else {
      this.bag.set([...items, { producto, cantidad: 1 }]);
    }
    this.toast.show(`${producto.nombre} agregada a la bolsa`, 'success');
  }

  protected cambiarCantidadBolsa(productoId: number, delta: number): void {
    this.bag.update((items) =>
      items
        .map((item) => {
          if (item.producto.id !== productoId) return item;
          const next = item.cantidad + delta;
          if (next <= 0) return null;
          return { ...item, cantidad: Math.min(next, item.producto.stock) };
        })
        .filter((x): x is BagItem => x !== null)
    );
  }

  protected quitarDeBolsa(productoId: number): void {
    this.bag.update((items) => items.filter((i) => i.producto.id !== productoId));
  }

  protected abrirBolsa(): void {
    this.openNativeDialog(this.bagDialog()?.nativeElement);
  }

  protected cerrarBolsa(): void {
    this.closeNativeDialog(this.bagDialog()?.nativeElement);
  }

  protected finalizarPedidoDemo(): void {
    if (!this.isAuthenticated()) {
      this.toast.show('Inicia sesión o regístrate como Cliente para continuar con tu pedido.', 'info');
      return;
    }
    this.toast.show('Checkout online con pasarela de pagos disponible próximamente.', 'info');
  }

  protected logout(): void {
    this.auth.logout(false);
    this.toast.show('Sesión cerrada. Sigues navegando como Invitado.', 'info');
  }

  protected onDialogBackdropClick(event: MouseEvent, dialog?: HTMLDialogElement): void {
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
      this.closeNativeDialog(dialog);
    }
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
