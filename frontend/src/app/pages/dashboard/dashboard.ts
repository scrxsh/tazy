import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';
import {
  DashboardRepository,
  DashboardResumenDto,
  VentaDto,
  VentaRepository,
} from '../../core/repositories/ventas.repository';
import { AuthService } from '../../core/auth/auth.service';
import { ToastService } from '../../core/ui/toast.service';
import { extractApiError, formatCop } from '../../core/utils/format.utils';
import { M3Chart, M3ChartDataset } from '../../shared/ui/m3-chart/m3-chart';

@Component({
  selector: 'app-dashboard',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, DatePipe, M3Chart],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css',
})
export class Dashboard implements OnInit {
  private readonly dashboardRepo = inject(DashboardRepository);
  private readonly ventaRepo = inject(VentaRepository);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);

  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly resumen = signal<DashboardResumenDto | null>(null);
  protected readonly ventas = signal<VentaDto[]>([]);
  protected readonly downloadingId = signal<number | null>(null);

  protected readonly canSell = () => this.auth.hasAnyRole(['ADMIN', 'VENDEDOR']);
  protected readonly formatCop = formatCop;

  protected readonly salesTrendChart = computed<{
    labels: string[];
    datasets: M3ChartDataset[];
    subtitle: string;
  }>(() => {
    const source = this.ventas().filter((v) => v.estado === 'COMPLETADA');
    const fallback = (this.resumen()?.ultimasVentas ?? []).filter((v) => v.estado === 'COMPLETADA');
    const records = source.length > 0 ? source : fallback;

    if (records.length === 0) {
      return { labels: [], datasets: [], subtitle: 'Sin ventas completadas todavía' };
    }

    const byDay = new Map<string, number>();
    for (const v of records) {
      const dayKey = (v.fechaVenta ?? '').slice(0, 10);
      if (dayKey) {
        byDay.set(dayKey, (byDay.get(dayKey) ?? 0) + Number(v.totalPagado ?? 0));
      }
    }

    if (byDay.size >= 2) {
      const sortedDays = Array.from(byDay.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .slice(-12);
      return {
        labels: sortedDays.map(([d]) => `${d.slice(8, 10)}/${d.slice(5, 7)}`),
        datasets: [
          {
            label: 'Ingresos por día',
            data: sortedDays.map(([, total]) => total),
            colorRole: 'primary',
            fillArea: true,
          },
        ],
        subtitle: `Últimos ${sortedDays.length} días con facturación`,
      };
    }

    const recent = [...records].slice(0, 14).reverse();
    return {
      labels: recent.map((v) => v.numeroFactura.replace(/^FEV-\d{4}-/, '#')),
      datasets: [
        {
          label: 'Monto factura',
          data: recent.map((v) => Number(v.totalPagado ?? 0)),
          colorRole: 'primary',
          fillArea: true,
        },
      ],
      subtitle: `Últimas ${recent.length} facturas emitidas`,
    };
  });

  protected readonly paymentMethodChart = computed<{
    labels: string[];
    datasets: M3ChartDataset[];
  }>(() => {
    const source = this.ventas().filter((v) => v.estado === 'COMPLETADA');
    const fallback = (this.resumen()?.ultimasVentas ?? []).filter((v) => v.estado === 'COMPLETADA');
    const records = source.length > 0 ? source : fallback;

    if (records.length === 0) {
      return { labels: [], datasets: [] };
    }

    const byMethod = new Map<string, number>();
    for (const v of records) {
      const key = v.metodoPago ?? 'EFECTIVO';
      byMethod.set(key, (byMethod.get(key) ?? 0) + 1);
    }

    const entries = Array.from(byMethod.entries()).sort((a, b) => b[1] - a[1]);
    return {
      labels: entries.map(([method]) => method),
      datasets: [
        {
          label: 'Operaciones',
          data: entries.map(([, count]) => count),
          multiColor: true,
        },
      ],
    };
  });

  protected readonly topProductsChart = computed<{
    labels: string[];
    datasets: M3ChartDataset[];
  }>(() => {
    const items = this.resumen()?.topProductos ?? [];
    if (items.length === 0) {
      return { labels: [], datasets: [] };
    }

    return {
      labels: items.map((p) => (p.nombre.length > 22 ? `${p.nombre.slice(0, 21)}…` : p.nombre)),
      datasets: [
        {
          label: 'Unidades vendidas',
          data: items.map((p) => p.unidadesVendidas),
          colorRole: 'tertiary',
          multiColor: true,
        },
      ],
    };
  });

  ngOnInit(): void {
    this.cargarResumen();
  }

  protected cargarResumen(): void {
    this.loading.set(true);
    this.error.set(null);

    forkJoin({
      resumen: this.dashboardRepo.resumen(),
      ventas: this.canSell() ? this.ventaRepo.listar().pipe(catchError(() => of([]))) : of([]),
    }).subscribe({
      next: ({ resumen, ventas }) => {
        this.resumen.set(resumen);
        this.ventas.set(ventas);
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
}
