import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';
import {
  ProductoDto,
  ProductoRepository,
  ProveedorDto,
  ProveedorRepository,
} from '../../core/repositories/catalogo.repository';
import {
  ClienteDto,
  ClienteRepository,
  EmpleadoDto,
  EmpleadoRepository,
} from '../../core/repositories/personas.repository';
import {
  DashboardRepository,
  DashboardResumenDto,
  EstadoVenta,
  MetodoPago,
  VentaDto,
  VentaRepository,
} from '../../core/repositories/ventas.repository';
import { AuthService } from '../../core/auth/auth.service';
import { ToastService } from '../../core/ui/toast.service';
import { extractApiError, formatCop } from '../../core/utils/format.utils';
import { M3Chart, M3ChartDataset } from '../../shared/ui/m3-chart/m3-chart';

type PeriodFilter = 'all' | '7d' | '30d' | '90d' | 'month';
type TrendMetric = 'ingresos' | 'ticket' | 'operaciones';
type PaymentMetric = 'ingresos' | 'operaciones';
type TopProductMetric = 'ingresos' | 'unidades';

export interface RelevantClientItem {
  id: number;
  nombre: string;
  compras: number;
  ticketPromedio: number;
  totalGastado: number;
}

export interface RelevantProviderItem {
  id: number;
  nombreEmpresa: string;
  encargado: string;
  productosCount: number;
  unidadesStock: number;
  valorStock: number;
}

export interface RelevantEmployeeItem {
  id: number;
  nombre: string;
  cargo: string;
  ventasCount: number;
  ticketPromedio: number;
  totalFacturado: number;
}

export interface BiActionItem {
  id: string;
  severity: 'critical' | 'warning' | 'info';
  title: string;
  why: string;
  action: string;
  owner: string;
  route: string;
}

export interface SizeStockDistribution {
  talla: string;
  unidades: number;
  referencias: number;
  porcentaje: number;
}

@Component({
  selector: 'app-dashboard',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, DatePipe, FormsModule, M3Chart],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css',
})
export class Dashboard implements OnInit {
  private readonly dashboardRepo = inject(DashboardRepository);
  private readonly ventaRepo = inject(VentaRepository);
  private readonly productoRepo = inject(ProductoRepository);
  private readonly proveedorRepo = inject(ProveedorRepository);
  private readonly clienteRepo = inject(ClienteRepository);
  private readonly empleadoRepo = inject(EmpleadoRepository);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);

  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly resumen = signal<DashboardResumenDto | null>(null);
  protected readonly ventas = signal<VentaDto[]>([]);
  protected readonly productos = signal<ProductoDto[]>([]);
  protected readonly proveedores = signal<ProveedorDto[]>([]);
  protected readonly clientes = signal<ClienteDto[]>([]);
  protected readonly empleados = signal<EmpleadoDto[]>([]);
  protected readonly lastUpdatedAt = signal<Date | null>(null);
  protected readonly downloadingId = signal<number | null>(null);

  // Filtros BI de corte superior
  protected readonly filtroPeriodo = signal<PeriodFilter>('all');
  protected readonly filtroMetodoPago = signal<MetodoPago | ''>('');
  protected readonly filtroEmpleado = signal<string>('');
  protected readonly filtroEstado = signal<EstadoVenta | ''>('COMPLETADA');

  // Selectores de métrica por gráfica (sin mezclar ejes)
  protected readonly trendMetric = signal<TrendMetric>('ingresos');
  protected readonly paymentMetric = signal<PaymentMetric>('ingresos');
  protected readonly topProductMetric = signal<TopProductMetric>('ingresos');

  protected readonly canSell = computed(() => this.auth.hasAnyRole(['ADMIN', 'VENDEDOR']));
  protected readonly isAdmin = computed(() => this.auth.hasAnyRole(['ADMIN']));
  protected readonly formatCop = formatCop;

  protected readonly metodosPagoOptions: readonly { id: MetodoPago; label: string }[] = [
    { id: 'EFECTIVO', label: 'Efectivo' },
    { id: 'NEQUI', label: 'Nequi' },
    { id: 'TARJETA', label: 'Tarjeta' },
    { id: 'TRANSFERENCIA', label: 'Transferencia' },
    { id: 'DAVIPLATA', label: 'Daviplata' },
  ];

  protected readonly hasActiveFilters = computed(
    () =>
      this.filtroPeriodo() !== 'all' ||
      this.filtroMetodoPago() !== '' ||
      this.filtroEmpleado() !== '' ||
      this.filtroEstado() !== 'COMPLETADA'
  );

  protected readonly vendedoresDisponibles = computed(() => {
    const names = new Set<string>();
    for (const v of this.ventas()) {
      if (v.empleadoNombre) names.add(v.empleadoNombre);
    }
    for (const e of this.empleados()) {
      if (e.nombre) names.add(e.nombre);
    }
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  });

  /**
   * Ventas filtradas por periodo, método de pago y vendedor (incluye ambos estados
   * para calcular correctamente el denominador de la tasa de efectividad/anulación).
   */
  private readonly ventasSegmentoBase = computed<VentaDto[]>(() => {
    const period = this.filtroPeriodo();
    const method = this.filtroMetodoPago();
    const employee = this.filtroEmpleado();
    const cutoff = this.computePeriodStart(period);

    return this.ventas().filter((v) => {
      if (method && v.metodoPago !== method) return false;
      if (employee && v.empleadoNombre !== employee) return false;
      if (cutoff) {
        const dt = new Date(v.fechaVenta);
        if (Number.isNaN(dt.getTime()) || dt < cutoff) return false;
      }
      return true;
    });
  });

  protected readonly ventasFiltradas = computed<VentaDto[]>(() => {
    const estado = this.filtroEstado();
    return this.ventasSegmentoBase().filter((v) => !estado || v.estado === estado);
  });

  protected readonly ventasCompletadasCorte = computed<VentaDto[]>(() =>
    this.ventasSegmentoBase().filter((v) => v.estado === 'COMPLETADA')
  );

  protected readonly kpisBi = computed(() => {
    const data = this.resumen();
    const baseSegment = this.ventasSegmentoBase();
    const completed = this.ventasCompletadasCorte();
    const filtered = this.ventasFiltradas();

    const useLiveVentas = this.ventas().length > 0 || this.hasActiveFilters();
    const completedCount = useLiveVentas ? completed.length : (data?.ventasTotales ?? 0);

    const ingresosNetos = useLiveVentas
      ? completed.reduce((acc, v) => acc + Number(v.totalPagado ?? 0), 0)
      : Number(data?.ingresosTotales ?? 0);

    const baseGravable = completed.reduce((acc, v) => acc + Number(v.subtotal ?? 0), 0);
    const totalIva = completed.reduce((acc, v) => acc + Number(v.totalIva ?? 0), 0);

    const ticketPromedio = completedCount > 0 ? ingresosNetos / completedCount : 0;
    const ticketMaximo = completed.reduce(
      (max, v) => Math.max(max, Number(v.totalPagado ?? 0)),
      0
    );

    let unidadesVendidas = 0;
    for (const v of completed) {
      for (const d of v.detalles ?? []) {
        unidadesVendidas += Number(d.cantidad ?? 0);
      }
    }
    if (unidadesVendidas === 0 && !this.hasActiveFilters() && data?.topProductos?.length) {
      unidadesVendidas = data.topProductos.reduce((acc, p) => acc + Number(p.unidadesVendidas ?? 0), 0);
    }
    const unidadesPorTicket = completedCount > 0 ? unidadesVendidas / completedCount : 0;

    const totalOperacionesSegmento = baseSegment.length;
    const anuladasCount = baseSegment.filter((v) => v.estado === 'ANULADA').length;
    const tasaEfectividad =
      totalOperacionesSegmento > 0 ? (completed.length / totalOperacionesSegmento) * 100 : 100;
    const tasaAnulacion =
      totalOperacionesSegmento > 0 ? (anuladasCount / totalOperacionesSegmento) * 100 : 0;

    const activeProducts = this.productos().filter((p) => p.activo);
    const valorInventario = activeProducts.reduce(
      (acc, p) => acc + Number(p.precioFinal ?? 0) * Number(p.stock ?? 0),
      0
    );
    const unidadesEnStock = activeProducts.reduce((acc, p) => acc + Number(p.stock ?? 0), 0);

    const comprasPorCliente = new Map<number, number>();
    for (const v of completed) {
      comprasPorCliente.set(v.clienteId, (comprasPorCliente.get(v.clienteId) ?? 0) + 1);
    }
    const clientesConCompra = comprasPorCliente.size;
    const clientesRecurrentes = Array.from(comprasPorCliente.values()).filter((n) => n >= 2).length;
    const tasaRecurrencia =
      clientesConCompra > 0 ? (clientesRecurrentes / clientesConCompra) * 100 : 0;

    return {
      operacionesEnCorte: filtered.length,
      ingresosNetos,
      baseGravable,
      totalIva,
      completedCount,
      ticketPromedio,
      ticketMaximo,
      unidadesVendidas,
      unidadesPorTicket,
      totalOperacionesSegmento,
      anuladasCount,
      tasaEfectividad,
      tasaAnulacion,
      valorInventario,
      unidadesEnStock,
      clientesConCompra,
      clientesRecurrentes,
      tasaRecurrencia,
    };
  });

  protected readonly salesTrendChart = computed<{
    labels: string[];
    datasets: M3ChartDataset[];
    subtitle: string;
    isCurrency: boolean;
  }>(() => {
    const metric = this.trendMetric();
    const stateFilter = this.filtroEstado();
    const source = stateFilter === 'ANULADA' ? this.ventasFiltradas() : this.ventasCompletadasCorte();
    const fallback = (this.resumen()?.ultimasVentas ?? []).filter((v) => v.estado === 'COMPLETADA');
    const records = source.length > 0 ? source : this.hasActiveFilters() ? [] : fallback;

    if (records.length === 0) {
      return {
        labels: [],
        datasets: [],
        subtitle: 'Sin operaciones en el corte seleccionado',
        isCurrency: metric !== 'operaciones',
      };
    }

    const byDay = new Map<string, { total: number; count: number }>();
    for (const v of records) {
      const dayKey = (v.fechaVenta ?? '').slice(0, 10);
      if (dayKey) {
        const cur = byDay.get(dayKey) ?? { total: 0, count: 0 };
        cur.total += Number(v.totalPagado ?? 0);
        cur.count += 1;
        byDay.set(dayKey, cur);
      }
    }

    if (byDay.size >= 2) {
      const sortedDays = Array.from(byDay.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .slice(-14);

      const data = sortedDays.map(([, agg]) => {
        if (metric === 'operaciones') return agg.count;
        if (metric === 'ticket') return Math.round(agg.total / Math.max(1, agg.count));
        return agg.total;
      });

      const labelMap: Record<TrendMetric, string> = {
        ingresos: 'Ingresos por día',
        ticket: 'Ticket promedio diario',
        operaciones: 'Operaciones por día',
      };

      return {
        labels: sortedDays.map(([d]) => `${d.slice(8, 10)}/${d.slice(5, 7)}`),
        datasets: [
          {
            label: labelMap[metric],
            data,
            colorRole: metric === 'ticket' ? 'tertiary' : metric === 'operaciones' ? 'secondary' : 'primary',
            fillArea: true,
          },
        ],
        subtitle: `Últimos ${sortedDays.length} días activos del corte`,
        isCurrency: metric !== 'operaciones',
      };
    }

    const recent = [...records].slice(0, 12).reverse();
    return {
      labels: recent.map((v) => v.numeroFactura.replace(/^FEV-\d{4}-/, '#')),
      datasets: [
        {
          label: metric === 'operaciones' ? 'Operación' : 'Monto factura',
          data: recent.map((v) => (metric === 'operaciones' ? 1 : Number(v.totalPagado ?? 0))),
          colorRole: 'primary',
          fillArea: true,
        },
      ],
      subtitle: `Últimas ${recent.length} facturas en el corte`,
      isCurrency: metric !== 'operaciones',
    };
  });

  protected readonly paymentMethodChart = computed<{
    labels: string[];
    datasets: M3ChartDataset[];
    isCurrency: boolean;
  }>(() => {
    const metric = this.paymentMetric();
    const source = this.ventasFiltradas();
    const fallback = (this.resumen()?.ultimasVentas ?? []).filter((v) => v.estado === 'COMPLETADA');
    const records = source.length > 0 ? source : this.hasActiveFilters() ? [] : fallback;

    if (records.length === 0) {
      return { labels: [], datasets: [], isCurrency: metric === 'ingresos' };
    }

    const byMethod = new Map<string, { ingresos: number; ops: number }>();
    for (const v of records) {
      const key = v.metodoPago ?? 'EFECTIVO';
      const cur = byMethod.get(key) ?? { ingresos: 0, ops: 0 };
      cur.ingresos += Number(v.totalPagado ?? 0);
      cur.ops += 1;
      byMethod.set(key, cur);
    }

    const entries = Array.from(byMethod.entries()).sort((a, b) =>
      metric === 'ingresos' ? b[1].ingresos - a[1].ingresos : b[1].ops - a[1].ops
    );

    return {
      labels: entries.map(([method]) => method),
      datasets: [
        {
          label: metric === 'ingresos' ? 'Ingresos (COP)' : 'Operaciones',
          data: entries.map(([, agg]) => (metric === 'ingresos' ? agg.ingresos : agg.ops)),
          multiColor: true,
        },
      ],
      isCurrency: metric === 'ingresos',
    };
  });

  protected readonly salesByEmployeeChart = computed<{
    labels: string[];
    datasets: M3ChartDataset[];
  }>(() => {
    const list = this.empleadosRelevantes().filter((e) => e.totalFacturado > 0);
    if (list.length === 0) {
      return { labels: [], datasets: [] };
    }
    return {
      labels: list.map((e) => (e.nombre.length > 18 ? `${e.nombre.slice(0, 17)}…` : e.nombre)),
      datasets: [
        {
          label: 'Facturación (COP)',
          data: list.map((e) => e.totalFacturado),
          colorRole: 'primary',
          multiColor: true,
        },
      ],
    };
  });

  protected readonly categoryChart = computed<{
    labels: string[];
    datasets: M3ChartDataset[];
    subtitle: string;
  }>(() => {
    const prodById = new Map<number, ProductoDto>();
    for (const p of this.productos()) {
      prodById.set(p.id, p);
    }

    const revenueByCategory = new Map<string, number>();
    for (const v of this.ventasCompletadasCorte()) {
      for (const d of v.detalles ?? []) {
        const tipo = prodById.get(d.productoId)?.tipo?.trim() || 'Sin categoría';
        revenueByCategory.set(tipo, (revenueByCategory.get(tipo) ?? 0) + Number(d.subtotal ?? 0));
      }
    }

    if (revenueByCategory.size > 0) {
      const entries = Array.from(revenueByCategory.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6);
      return {
        labels: entries.map(([cat]) => cat),
        datasets: [
          {
            label: 'Ingresos por categoría',
            data: entries.map(([, total]) => total),
            multiColor: true,
          },
        ],
        subtitle: 'Facturación acumulada por línea textil',
      };
    }

    const stockValueByCat = new Map<string, number>();
    for (const p of this.productos()) {
      if (!p.activo) continue;
      const tipo = p.tipo?.trim() || 'General';
      stockValueByCat.set(
        tipo,
        (stockValueByCat.get(tipo) ?? 0) + Number(p.precioFinal ?? 0) * Number(p.stock ?? 0)
      );
    }

    if (stockValueByCat.size === 0) {
      return { labels: [], datasets: [], subtitle: 'Sin categorías registradas' };
    }

    const entries = Array.from(stockValueByCat.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);
    return {
      labels: entries.map(([cat]) => cat),
      datasets: [
        {
          label: 'Valor en stock (COP)',
          data: entries.map(([, total]) => total),
          colorRole: 'secondary',
          multiColor: true,
        },
      ],
      subtitle: 'Valorización de inventario por línea textil',
    };
  });

  protected readonly topProductsChart = computed<{
    labels: string[];
    datasets: M3ChartDataset[];
    isCurrency: boolean;
  }>(() => {
    const metric = this.topProductMetric();
    const byProd = new Map<number, { nombre: string; unidades: number; ingresos: number }>();

    for (const v of this.ventasCompletadasCorte()) {
      for (const d of v.detalles ?? []) {
        const cur = byProd.get(d.productoId) ?? {
          nombre: d.productoNombre,
          unidades: 0,
          ingresos: 0,
        };
        cur.unidades += Number(d.cantidad ?? 0);
        cur.ingresos += Number(d.subtotal ?? 0);
        byProd.set(d.productoId, cur);
      }
    }

    let items: { nombre: string; unidades: number; ingresos: number }[] = Array.from(byProd.values());

    if (items.length === 0 && !this.hasActiveFilters()) {
      items = (this.resumen()?.topProductos ?? []).map((p) => ({
        nombre: p.nombre,
        unidades: p.unidadesVendidas,
        ingresos: p.ingresos,
      }));
    }

    if (items.length === 0) {
      return { labels: [], datasets: [], isCurrency: metric === 'ingresos' };
    }

    const sorted = items
      .sort((a, b) => (metric === 'ingresos' ? b.ingresos - a.ingresos : b.unidades - a.unidades))
      .slice(0, 5);

    return {
      labels: sorted.map((p) => (p.nombre.length > 20 ? `${p.nombre.slice(0, 19)}…` : p.nombre)),
      datasets: [
        {
          label: metric === 'ingresos' ? 'Ingresos (COP)' : 'Unidades vendidas',
          data: sorted.map((p) => (metric === 'ingresos' ? p.ingresos : p.unidades)),
          colorRole: 'tertiary',
          multiColor: true,
        },
      ],
      isCurrency: metric === 'ingresos',
    };
  });

  protected readonly clientesRelevantes = computed<RelevantClientItem[]>(() => {
    const agg = new Map<number, { nombre: string; compras: number; total: number }>();
    for (const v of this.ventasCompletadasCorte()) {
      const cur = agg.get(v.clienteId) ?? {
        nombre: v.clienteNombre,
        compras: 0,
        total: 0,
      };
      cur.compras += 1;
      cur.total += Number(v.totalPagado ?? 0);
      agg.set(v.clienteId, cur);
    }

    if (agg.size > 0) {
      return Array.from(agg.entries())
        .map(([id, item]) => ({
          id,
          nombre: item.nombre,
          compras: item.compras,
          ticketPromedio: item.total / Math.max(1, item.compras),
          totalGastado: item.total,
        }))
        .sort((a, b) => b.totalGastado - a.totalGastado)
        .slice(0, 5);
    }

    if (!this.hasActiveFilters()) {
      return this.clientes()
        .slice(0, 5)
        .map((c) => ({
          id: c.id,
          nombre: c.nombre,
          compras: 0,
          ticketPromedio: 0,
          totalGastado: 0,
        }));
    }

    return [];
  });

  protected readonly proveedoresRelevantes = computed<RelevantProviderItem[]>(() => {
    const statsByProv = new Map<number, { productos: number; unidades: number; valor: number }>();
    for (const p of this.productos()) {
      if (!p.activo || !p.idProveedor) continue;
      const cur = statsByProv.get(p.idProveedor) ?? { productos: 0, unidades: 0, valor: 0 };
      cur.productos += 1;
      cur.unidades += Number(p.stock ?? 0);
      cur.valor += Number(p.precioFinal ?? 0) * Number(p.stock ?? 0);
      statsByProv.set(p.idProveedor, cur);
    }

    return this.proveedores()
      .map((prov) => {
        const stats = statsByProv.get(prov.id) ?? { productos: 0, unidades: 0, valor: 0 };
        return {
          id: prov.id,
          nombreEmpresa: prov.nombreEmpresa,
          encargado: prov.encargado,
          productosCount: stats.productos,
          unidadesStock: stats.unidades,
          valorStock: stats.valor,
        };
      })
      .sort((a, b) => b.valorStock - a.valorStock || b.productosCount - a.productosCount)
      .slice(0, 5);
  });

  protected readonly empleadosRelevantes = computed<RelevantEmployeeItem[]>(() => {
    const cargoById = new Map<number, string>();
    for (const emp of this.empleados()) {
      cargoById.set(emp.id, emp.cargo);
    }

    const agg = new Map<number, { nombre: string; ventas: number; total: number }>();
    for (const v of this.ventasCompletadasCorte()) {
      const cur = agg.get(v.empleadoId) ?? {
        nombre: v.empleadoNombre,
        ventas: 0,
        total: 0,
      };
      cur.ventas += 1;
      cur.total += Number(v.totalPagado ?? 0);
      agg.set(v.empleadoId, cur);
    }

    if (agg.size > 0) {
      return Array.from(agg.entries())
        .map(([id, item]) => ({
          id,
          nombre: item.nombre,
          cargo: cargoById.get(id) ?? 'Equipo comercial',
          ventasCount: item.ventas,
          ticketPromedio: item.total / Math.max(1, item.ventas),
          totalFacturado: item.total,
        }))
        .sort((a, b) => b.totalFacturado - a.totalFacturado)
        .slice(0, 5);
    }

    if (!this.hasActiveFilters()) {
      return this.empleados()
        .slice(0, 5)
        .map((e) => ({
          id: e.id,
          nombre: e.nombre,
          cargo: e.cargo,
          ventasCount: 0,
          ticketPromedio: 0,
          totalFacturado: 0,
        }));
    }

    return [];
  });

  protected readonly ultimasVentasCompactas = computed(() => {
    const list = this.ventasFiltradas();
    if (list.length > 0 || this.hasActiveFilters()) {
      return list.slice(0, 5);
    }
    return (this.resumen()?.ultimasVentas ?? []).slice(0, 5);
  });

  protected readonly distribucionTallas = computed<SizeStockDistribution[]>(() => {
    const bySize = new Map<string, { unidades: number; referencias: number }>();
    let totalUnidades = 0;

    for (const p of this.productos()) {
      if (!p.activo) continue;
      const talla = p.talla?.trim() || 'Única';
      const stock = Number(p.stock ?? 0);
      totalUnidades += stock;
      const cur = bySize.get(talla) ?? { unidades: 0, referencias: 0 };
      cur.unidades += stock;
      cur.referencias += 1;
      bySize.set(talla, cur);
    }

    return Array.from(bySize.entries())
      .map(([talla, agg]) => ({
        talla,
        unidades: agg.unidades,
        referencias: agg.referencias,
        porcentaje: totalUnidades > 0 ? Math.round((agg.unidades / totalUnidades) * 100) : 0,
      }))
      .sort((a, b) => b.unidades - a.unidades || b.referencias - a.referencias)
      .slice(0, 6);
  });

  protected readonly biActions = computed<BiActionItem[]>(() => {
    const actions: BiActionItem[] = [];
    const data = this.resumen();
    const kpi = this.kpisBi();

    const outOfStock = (data?.productosStockBajo ?? []).filter((p) => p.stock <= 0).length;
    if ((data?.stockBajoCount ?? 0) > 0) {
      actions.push({
        id: 'stock-risk',
        severity: outOfStock > 0 ? 'critical' : 'warning',
        title:
          outOfStock > 0
            ? `${outOfStock} prenda(s) agotadas y ${data!.stockBajoCount} en alerta`
            : `${data!.stockBajoCount} prenda(s) por debajo del stock mínimo`,
        why: 'Riesgo de quiebre de stock en piso de venta.',
        action: 'Generar orden de reposición con el proveedor principal',
        owner: 'Almacén / Admin',
        route: '/productos',
      });
    }

    if (kpi.tasaAnulacion > 10 && kpi.totalOperacionesSegmento >= 3) {
      actions.push({
        id: 'cancel-rate',
        severity: 'critical',
        title: `Tasa de anulación elevada (${kpi.tasaAnulacion.toFixed(1)}%)`,
        why: `${kpi.anuladasCount} de ${kpi.totalOperacionesSegmento} facturas fueron anuladas en el corte.`,
        action: 'Auditar motivos de anulación y validar stock antes de facturar',
        owner: 'Administración',
        route: '/reportes',
      });
    }

    if (kpi.completedCount > 0 && kpi.tasaRecurrencia < 25 && kpi.clientesConCompra >= 3) {
      actions.push({
        id: 'retention',
        severity: 'info',
        title: `Recurrencia de clientes en ${kpi.tasaRecurrencia.toFixed(0)}%`,
        why: 'La mayoría de ingresos proviene de compras únicas en este corte.',
        action: 'Activar seguimiento postventa sobre clientes top del periodo',
        owner: 'Equipo Comercial',
        route: '/usuarios',
      });
    }

    if (actions.length === 0) {
      actions.push({
        id: 'healthy',
        severity: 'info',
        title: 'Operación dentro de umbrales saludables',
        why: 'Sin quiebres críticos de stock ni desviaciones en anulaciones.',
        action: 'Revisar proyección de demanda ML para planear próxima colección',
        owner: 'Administración',
        route: '/analytics',
      });
    }

    return actions.slice(0, 3);
  });

  ngOnInit(): void {
    this.cargarResumen();
  }

  protected limpiarFiltros(): void {
    this.filtroPeriodo.set('all');
    this.filtroMetodoPago.set('');
    this.filtroEmpleado.set('');
    this.filtroEstado.set('COMPLETADA');
  }

  protected cargarResumen(): void {
    this.loading.set(true);
    this.error.set(null);

    forkJoin({
      resumen: this.dashboardRepo.resumen(),
      ventas: this.canSell() ? this.ventaRepo.listar().pipe(catchError(() => of([]))) : of([]),
      productos: this.productoRepo.listar().pipe(catchError(() => of([]))),
      proveedores: this.proveedorRepo.listar().pipe(catchError(() => of([]))),
      clientes: this.clienteRepo.listar().pipe(catchError(() => of([]))),
      empleados: this.canSell() ? this.empleadoRepo.listar().pipe(catchError(() => of([]))) : of([]),
    }).subscribe({
      next: ({ resumen, ventas, productos, proveedores, clientes, empleados }) => {
        this.resumen.set(resumen);
        this.ventas.set(ventas);
        this.productos.set(productos);
        this.proveedores.set(proveedores);
        this.clientes.set(clientes);
        this.empleados.set(empleados);
        this.lastUpdatedAt.set(new Date());
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(extractApiError(err, 'No se pudo cargar el resumen del tablero'));
        this.loading.set(false);
      },
    });
  }

  protected descargarFactura(id: number, numeroFactura: string): void {
    if (this.downloadingId() === id) return;
    this.downloadingId.set(id);
    this.ventaRepo.descargarFacturaPdf(id).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${numeroFactura}.pdf`;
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

  private computePeriodStart(period: PeriodFilter): Date | null {
    if (period === 'all') return null;
    const now = new Date();
    if (period === 'month') {
      return new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
    }
    const days = period === '7d' ? 7 : period === '30d' ? 30 : 90;
    const start = new Date(now);
    start.setDate(start.getDate() - days);
    start.setHours(0, 0, 0, 0);
    return start;
  }
}
