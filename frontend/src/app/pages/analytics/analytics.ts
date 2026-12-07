import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { catchError, forkJoin, map, of } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { ProductoDto, ProductoRepository } from '../../core/repositories/catalogo.repository';
import {
  DashboardRepository,
  DashboardResumenDto,
  MetodoPago,
  PrediccionRepository,
  VentaDto,
  VentaRepository,
} from '../../core/repositories/ventas.repository';
import { ToastService } from '../../core/ui/toast.service';
import { extractApiError, formatCop } from '../../core/utils/format.utils';
import { M3Chart, M3ChartDataset } from '../../shared/ui/m3-chart/m3-chart';

type PeriodFilter = 'all' | '7d' | '30d' | '90d' | 'month';
type CurveMetric = 'revenue' | 'units';
type RotationMetric = 'ingresos' | 'unidades';

export interface SimulationPoint {
  precio: number;
  unidades: number;
  ingresoEstimado: number;
}

export interface FutureMlModule {
  id: string;
  title: string;
  tag: string;
  description: string;
  icon: string;
}

@Component({
  selector: 'app-analytics',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, M3Chart],
  templateUrl: './analytics.html',
  styleUrl: './analytics.css',
})
export class Analytics implements OnInit {
  private readonly prediccionRepo = inject(PrediccionRepository);
  private readonly dashboardRepo = inject(DashboardRepository);
  private readonly productoRepo = inject(ProductoRepository);
  private readonly ventaRepo = inject(VentaRepository);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);

  protected readonly precioConsulta = signal<number>(120000);
  protected readonly selectedPresetProductId = signal<string>('');
  protected readonly prediccionResultado = signal<number | null>(null);
  protected readonly prediciendo = signal(false);
  protected readonly simulandoCurva = signal(false);
  protected readonly entrenando = signal(false);
  protected readonly prediccionError = signal<string | null>(null);

  // Filtros ocultos por defecto según requerimiento UX
  protected readonly filtrosAbiertos = signal(false);
  protected readonly filtroPeriodo = signal<PeriodFilter>('all');
  protected readonly filtroCategoria = signal<string>('');
  protected readonly filtroMetodoPago = signal<MetodoPago | ''>('');

  protected readonly curveMetric = signal<CurveMetric>('revenue');
  protected readonly rotationMetric = signal<RotationMetric>('ingresos');

  protected readonly resumen = signal<DashboardResumenDto | null>(null);
  protected readonly productos = signal<ProductoDto[]>([]);
  protected readonly ventas = signal<VentaDto[]>([]);
  protected readonly curvePoints = signal<SimulationPoint[]>([]);
  protected readonly simulationHistory = signal<SimulationPoint[]>([]);

  protected readonly isAdmin = computed(() => this.auth.hasAnyRole(['ADMIN']));
  protected readonly canReadVentas = computed(() => this.auth.hasAnyRole(['ADMIN', 'VENDEDOR']));
  protected readonly formatCop = formatCop;

  protected readonly pricePresets = [
    { label: 'Económico', precio: 55000 },
    { label: 'Medio', precio: 110000 },
    { label: 'Premium', precio: 185000 },
    { label: 'Colección', precio: 260000 },
  ] as const;

  protected readonly futureMlModules: readonly FutureMlModule[] = [
    {
      id: 'season-forecast',
      title: 'Pronóstico por temporada y talla',
      tag: 'Series temporales',
      description: 'Proyección semanal de demanda por categoría textil y curva de tallas para planear compras.',
      icon: 'calendar_month',
    },
    {
      id: 'price-opt',
      title: 'Optimización dinámica de precios',
      tag: 'Elasticidad IA',
      description: 'Sugerencia automática del punto precio-descuento que maximiza margen bruto sin frenar rotación.',
      icon: 'price_change',
    },
    {
      id: 'auto-restock',
      title: 'Recomendador de reabastecimiento',
      tag: 'Stock inteligente',
      description: 'Cálculo de días de cobertura y órdenes sugeridas a proveedores antes de quiebres de inventario.',
      icon: 'inventory',
    },
    {
      id: 'rfm-churn',
      title: 'Segmentación RFM y riesgo de abandono',
      tag: 'Clientes ML',
      description: 'Detección de clientes frecuentes en riesgo de inactividad para campañas de reactivación.',
      icon: 'loyalty',
    },
    {
      id: 'anomaly-guard',
      title: 'Detección de anomalías en POS',
      tag: 'Auditoría IA',
      description: 'Alertas automáticas ante picos inusuales de anulaciones, descuentos o caídas de ticket promedio.',
      icon: 'radar',
    },
  ];

  protected readonly categoriasDisponibles = computed(() => {
    const set = new Set(this.productos().map((p) => p.tipo).filter(Boolean));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  });

  protected readonly activeFiltersCount = computed(() => {
    let count = 0;
    if (this.filtroPeriodo() !== 'all') count++;
    if (this.filtroCategoria()) count++;
    if (this.filtroMetodoPago()) count++;
    return count;
  });

  protected readonly ventasFiltradas = computed(() => {
    const period = this.filtroPeriodo();
    const method = this.filtroMetodoPago();
    const cat = this.filtroCategoria().trim().toLowerCase();
    const cutoff = this.computePeriodStart(period);
    const prodMap = new Map(this.productos().map((p) => [p.id, p]));

    return this.ventas().filter((v) => {
      if (v.estado !== 'COMPLETADA') return false;
      if (method && v.metodoPago !== method) return false;
      if (cutoff) {
        const dt = new Date(v.fechaVenta);
        if (Number.isNaN(dt.getTime()) || dt < cutoff) return false;
      }
      if (cat) {
        const matchesCategory = (v.detalles ?? []).some(
          (d) => prodMap.get(d.productoId)?.tipo?.toLowerCase() === cat
        );
        if (!matchesCategory) return false;
      }
      return true;
    });
  });

  protected readonly analyticsKpis = computed(() => {
    const activeProds = this.productos().filter((p) => p.activo);
    const sales = this.ventasFiltradas();

    let totalRevenue = 0;
    let totalUnits = 0;
    const soldProductIds = new Set<number>();
    for (const v of sales) {
      totalRevenue += Number(v.totalPagado ?? 0);
      for (const d of v.detalles ?? []) {
        totalUnits += Number(d.cantidad ?? 0);
        soldProductIds.add(d.productoId);
      }
    }

    const avgCatalogPrice =
      activeProds.length > 0
        ? activeProds.reduce((acc, p) => acc + Number(p.precioFinal ?? 0), 0) / activeProds.length
        : 0;
    const precioPromedioVendido = totalUnits > 0 ? totalRevenue / totalUnits : avgCatalogPrice;

    const skusConRotacion =
      soldProductIds.size > 0
        ? soldProductIds.size
        : (this.resumen()?.topProductos?.length ?? 0);
    const totalSkus = Math.max(activeProds.length, this.resumen()?.productosActivos ?? 0);
    const coberturaCatalogo = totalSkus > 0 ? (skusConRotacion / totalSkus) * 100 : 0;

    const lastUnits = this.prediccionResultado();
    const ingresoProyectado =
      lastUnits !== null ? Math.round(lastUnits * this.precioConsulta()) : null;

    return {
      precioPromedioVendido,
      coberturaCatalogo,
      skusConRotacion,
      totalSkus,
      lastUnits,
      ingresoProyectado,
      stockBajoCount: this.resumen()?.stockBajoCount ?? 0,
    };
  });

  protected readonly curveChart = computed<{
    labels: string[];
    datasets: M3ChartDataset[];
    isCurrency: boolean;
  }>(() => {
    const points = this.curvePoints();
    const metric = this.curveMetric();
    if (points.length === 0) {
      return { labels: [], datasets: [], isCurrency: metric === 'revenue' };
    }
    return {
      labels: points.map((p) => formatCop(p.precio)),
      datasets: [
        {
          label: metric === 'revenue' ? 'Ingreso proyectado (COP)' : 'Unidades estimadas',
          data: points.map((p) => (metric === 'revenue' ? p.ingresoEstimado : p.unidades)),
          colorRole: metric === 'revenue' ? 'primary' : 'tertiary',
          fillArea: true,
        },
      ],
      isCurrency: metric === 'revenue',
    };
  });

  protected readonly revenueChart = computed<{
    labels: string[];
    datasets: M3ChartDataset[];
    isCurrency: boolean;
  }>(() => {
    const metric = this.rotationMetric();
    const cat = this.filtroCategoria().trim().toLowerCase();
    const prodMap = new Map(this.productos().map((p) => [p.id, p]));

    const agg = new Map<number, { nombre: string; unidades: number; ingresos: number }>();
    for (const v of this.ventasFiltradas()) {
      for (const d of v.detalles ?? []) {
        if (cat && prodMap.get(d.productoId)?.tipo?.toLowerCase() !== cat) continue;
        const cur = agg.get(d.productoId) ?? {
          nombre: d.productoNombre,
          unidades: 0,
          ingresos: 0,
        };
        cur.unidades += Number(d.cantidad ?? 0);
        cur.ingresos += Number(d.subtotal ?? 0);
        agg.set(d.productoId, cur);
      }
    }

    let items = Array.from(agg.values());
    if (items.length === 0 && this.activeFiltersCount() === 0) {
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
      .slice(0, 6);

    return {
      labels: sorted.map((i) => (i.nombre.length > 18 ? `${i.nombre.slice(0, 17)}…` : i.nombre)),
      datasets: [
        {
          label: metric === 'ingresos' ? 'Ingresos (COP)' : 'Unidades vendidas',
          data: sorted.map((i) => (metric === 'ingresos' ? i.ingresos : i.unidades)),
          multiColor: true,
        },
      ],
      isCurrency: metric === 'ingresos',
    };
  });

  protected readonly categoryMixChart = computed<{
    labels: string[];
    datasets: M3ChartDataset[];
  }>(() => {
    const prodMap = new Map(this.productos().map((p) => [p.id, p]));
    const cat = this.filtroCategoria().trim().toLowerCase();
    const byCat = new Map<string, number>();

    for (const v of this.ventasFiltradas()) {
      for (const d of v.detalles ?? []) {
        const tipo = prodMap.get(d.productoId)?.tipo?.trim() || 'General';
        if (cat && tipo.toLowerCase() !== cat) continue;
        byCat.set(tipo, (byCat.get(tipo) ?? 0) + Number(d.subtotal ?? 0));
      }
    }

    if (byCat.size === 0) {
      for (const p of this.productos()) {
        if (!p.activo) continue;
        const tipo = p.tipo?.trim() || 'General';
        if (cat && tipo.toLowerCase() !== cat) continue;
        byCat.set(tipo, (byCat.get(tipo) ?? 0) + Number(p.precioFinal ?? 0) * Number(p.stock ?? 0));
      }
    }

    if (byCat.size === 0) {
      return { labels: [], datasets: [] };
    }

    const sorted = Array.from(byCat.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);
    return {
      labels: sorted.map(([c]) => c),
      datasets: [
        {
          label: 'Valor por categoría (COP)',
          data: sorted.map(([, val]) => val),
          multiColor: true,
        },
      ],
    };
  });

  ngOnInit(): void {
    this.cargarDatos();
  }

  protected cargarDatos(): void {
    forkJoin({
      resumen: this.dashboardRepo.resumen().pipe(catchError(() => of(null))),
      productos: this.productoRepo.listar().pipe(catchError(() => of([]))),
      ventas: this.canReadVentas()
        ? this.ventaRepo.listar().pipe(catchError(() => of([])))
        : of([]),
    }).subscribe(({ resumen, productos, ventas }) => {
      if (resumen) this.resumen.set(resumen);
      this.productos.set(productos);
      this.ventas.set(ventas);
    });
  }

  protected limpiarFiltros(): void {
    this.filtroPeriodo.set('all');
    this.filtroCategoria.set('');
    this.filtroMetodoPago.set('');
  }

  protected seleccionarProductoReferencia(productId: string): void {
    this.selectedPresetProductId.set(productId);
    const prod = this.productos().find((p) => String(p.id) === productId);
    if (prod) {
      this.precioConsulta.set(Math.round(prod.precioFinal));
    }
  }

  protected consultarPrediccion(): void {
    const precio = Number(this.precioConsulta());
    if (!Number.isFinite(precio) || precio <= 0 || this.prediciendo()) {
      this.prediccionError.set('Ingresa un valor de precio válido mayor a cero.');
      return;
    }

    this.prediciendo.set(true);
    this.prediccionError.set(null);

    this.prediccionRepo.predecir(precio).subscribe({
      next: (valor) => {
        this.prediciendo.set(false);
        this.prediccionResultado.set(valor);
        const point: SimulationPoint = {
          precio,
          unidades: Number(valor.toFixed(2)),
          ingresoEstimado: Math.round(precio * valor),
        };
        this.simulationHistory.update((hist) => [point, ...hist].slice(0, 6));
      },
      error: (err) => {
        this.prediciendo.set(false);
        this.prediccionError.set(
          extractApiError(err, 'No hay un modelo entrenado todavía. Entrena la red con ventas previas.')
        );
      },
    });
  }

  protected simularCurvaElasticidad(): void {
    const basePrice = Number(this.precioConsulta());
    if (!Number.isFinite(basePrice) || basePrice <= 0 || this.simulandoCurva()) {
      this.prediccionError.set('Ingresa un precio base válido para simular la curva.');
      return;
    }

    const multipliers = [0.7, 0.85, 1, 1.15, 1.3];
    const prices = multipliers.map((m) => Math.max(1000, Math.round((basePrice * m) / 100) * 100));

    this.simulandoCurva.set(true);
    this.prediccionError.set(null);

    forkJoin(
      prices.map((p) =>
        this.prediccionRepo.predecir(p).pipe(
          map((unidades) => ({
            precio: p,
            unidades: Number(unidades.toFixed(2)),
            ingresoEstimado: Math.round(p * unidades),
          }))
        )
      )
    ).subscribe({
      next: (points) => {
        this.simulandoCurva.set(false);
        this.curvePoints.set(points);
        const center = points[2];
        if (center) {
          this.prediccionResultado.set(center.unidades);
        }
      },
      error: (err) => {
        this.simulandoCurva.set(false);
        this.prediccionError.set(
          extractApiError(err, 'No se pudo generar la curva. Verifica que el modelo esté entrenado.')
        );
      },
    });
  }

  protected entrenarModelo(): void {
    if (!this.isAdmin() || this.entrenando()) return;
    this.entrenando.set(true);
    this.prediccionError.set(null);

    this.prediccionRepo.entrenar().subscribe({
      next: () => {
        this.entrenando.set(false);
        this.toast.show('Red neuronal entrenada correctamente con el historial de ventas', 'success');
      },
      error: (err) => {
        this.entrenando.set(false);
        this.toast.show(extractApiError(err, 'No se pudo entrenar la red neuronal'), 'error');
      },
    });
  }

  protected notifyFutureModule(title: string): void {
    this.toast.show(`"${title}" estará disponible en una próxima actualización de IA.`, 'info');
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
