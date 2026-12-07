import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/auth/auth.service';
import {
  DashboardRepository,
  DashboardResumenDto,
  PrediccionRepository,
} from '../../core/repositories/ventas.repository';
import { ToastService } from '../../core/ui/toast.service';
import { extractApiError, formatCop } from '../../core/utils/format.utils';
import { M3Chart, M3ChartDataset } from '../../shared/ui/m3-chart/m3-chart';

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
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);

  protected readonly precioConsulta = signal<number>(120000);
  protected readonly prediccionResultado = signal<number | null>(null);
  protected readonly prediciendo = signal(false);
  protected readonly entrenando = signal(false);
  protected readonly prediccionError = signal<string | null>(null);

  protected readonly resumen = signal<DashboardResumenDto | null>(null);
  protected readonly isAdmin = computed(() => this.auth.hasAnyRole(['ADMIN']));
  protected readonly formatCop = formatCop;

  protected readonly revenueChart = computed<{
    labels: string[];
    datasets: M3ChartDataset[];
  }>(() => {
    const items = this.resumen()?.topProductos ?? [];
    if (items.length === 0) {
      return { labels: [], datasets: [] };
    }
    return {
      labels: items.map((i) => (i.nombre.length > 18 ? `${i.nombre.slice(0, 17)}…` : i.nombre)),
      datasets: [
        {
          label: 'Ingresos (COP)',
          data: items.map((i) => i.ingresos),
          multiColor: true,
        },
      ],
    };
  });

  ngOnInit(): void {
    this.dashboardRepo.resumen().subscribe({
      next: (data) => this.resumen.set(data),
      error: () => undefined,
    });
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
      },
      error: (err) => {
        this.prediciendo.set(false);
        this.prediccionError.set(
          extractApiError(err, 'No hay un modelo entrenado todavía. Entrena la red con ventas previas.')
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
}
