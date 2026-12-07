import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  PLATFORM_ID,
  effect,
  inject,
  input,
  viewChild,
} from '@angular/core';
import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import {
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  ChartConfiguration,
  DoughnutController,
  Filler,
  Legend,
  LineController,
  LineElement,
  LinearScale,
  PointElement,
  Tooltip,
} from 'chart.js';
import { ThemeService } from '../../../core/theme/theme.service';

Chart.register(
  LineController,
  BarController,
  DoughnutController,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Tooltip,
  Legend,
  Filler
);

export type M3ColorRole = 'primary' | 'secondary' | 'tertiary' | 'success' | 'warning' | 'error';

export interface M3ChartDataset {
  label: string;
  data: readonly number[];
  colorRole?: M3ColorRole;
  fillArea?: boolean;
  multiColor?: boolean;
}

@Component({
  selector: 'app-m3-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './m3-chart.html',
})
export class M3Chart {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  private readonly theme = inject(ThemeService);

  private readonly canvasRef = viewChild<ElementRef<HTMLCanvasElement>>('chartCanvas');
  private chartInstance: Chart | null = null;

  readonly type = input.required<'line' | 'bar' | 'doughnut'>();
  readonly labels = input.required<readonly string[]>();
  readonly datasets = input.required<readonly M3ChartDataset[]>();
  readonly horizontal = input<boolean>(false);
  readonly ariaLabel = input<string>('Gráfica de métricas');
  readonly heightClass = input<string>('h-64');
  readonly currencyFormat = input<boolean>(false);

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.chartInstance?.destroy();
      this.chartInstance = null;
    });

    effect(() => {
      const chartType = this.type();
      const labels = [...this.labels()];
      const rawDatasets = this.datasets();
      const isHorizontal = this.horizontal();
      const isCurrency = this.currencyFormat();
      const canvasEl = this.canvasRef()?.nativeElement;

      // Leer señales reactivas de tema para refrescar colores y movimiento al instante.
      this.theme.resolvedTheme();
      this.theme.palette();
      this.theme.colorVision();
      const reducedMotion = this.theme.reducedMotion();

      if (!isPlatformBrowser(this.platformId) || !canvasEl) {
        return;
      }

      let ctx: CanvasRenderingContext2D | null = null;
      try {
        ctx = canvasEl.getContext('2d');
      } catch {
        ctx = null;
      }
      if (!ctx) {
        return;
      }

      this.chartInstance?.destroy();
      this.chartInstance = null;

      const paletteColors: Record<M3ColorRole, string> = {
        primary: this.readToken('--md-sys-color-primary', '#2653b5'),
        secondary: this.readToken('--md-sys-color-secondary', '#565e71'),
        tertiary: this.readToken('--md-sys-color-tertiary', '#705574'),
        success: this.readToken('--md-sys-color-success', '#146c2e'),
        warning: this.readToken('--md-sys-color-warning', '#8f4c00'),
        error: this.readToken('--md-sys-color-error', '#ba1a1a'),
      };
      const multiPalette = [
        paletteColors.primary,
        paletteColors.tertiary,
        paletteColors.success,
        paletteColors.secondary,
        paletteColors.warning,
        paletteColors.error,
      ];

      const onSurface = this.readToken('--md-sys-color-on-surface', '#1a1b21');
      const onSurfaceVariant = this.readToken('--md-sys-color-on-surface-variant', '#44464f');
      const outlineVariant = this.readToken('--md-sys-color-outline-variant', '#c5c6d0');
      const surfaceContainerLow = this.readToken('--md-sys-color-surface-container-low', '#f4f3fa');
      const inverseSurface = this.readToken('--md-sys-color-inverse-surface', '#2f3036');
      const inverseOnSurface = this.readToken('--md-sys-color-inverse-on-surface', '#f1f0f7');

      const formatVal = (value: number): string => {
        if (!isCurrency) {
          return new Intl.NumberFormat('es-CO').format(value);
        }
        return new Intl.NumberFormat('es-CO', {
          style: 'currency',
          currency: 'COP',
          maximumFractionDigits: 0,
        }).format(value);
      };

      const formatCompactAxis = (value: number): string => {
        if (!isCurrency) {
          return new Intl.NumberFormat('es-CO', {
            notation: 'compact',
            maximumFractionDigits: 1,
          }).format(value);
        }
        return new Intl.NumberFormat('es-CO', {
          style: 'currency',
          currency: 'COP',
          notation: 'compact',
          maximumFractionDigits: 1,
        }).format(value);
      };

      const basePlugins = {
        legend: {
          display: chartType === 'doughnut' || rawDatasets.length > 1,
          position: (chartType === 'doughnut' ? 'bottom' : 'top') as 'bottom' | 'top',
          labels: {
            color: onSurface,
            usePointStyle: true,
            pointStyle: 'circle' as const,
            padding: 14,
            font: {
              family: '"Space Grotesk", ui-sans-serif, system-ui, sans-serif',
              size: 12,
              weight: 600,
            },
          },
        },
        tooltip: {
          backgroundColor: inverseSurface,
          titleColor: inverseOnSurface,
          bodyColor: inverseOnSurface,
          cornerRadius: 12,
          padding: 10,
          displayColors: true,
          titleFont: {
            family: '"Space Grotesk", ui-sans-serif, system-ui, sans-serif',
            size: 12,
            weight: 700,
          },
          bodyFont: {
            family: '"Space Grotesk", ui-sans-serif, system-ui, sans-serif',
            size: 12,
          },
          callbacks: {
            label: (ctxItem: {
              raw: unknown;
              dataset: { label?: string };
              parsed: unknown;
            }) => {
              const parsed = ctxItem.parsed as { x?: number | null; y?: number | null } | null;
              const num =
                chartType === 'doughnut'
                  ? Number(ctxItem.raw ?? 0)
                  : Number((isHorizontal ? parsed?.x : parsed?.y) ?? 0);
              return ` ${ctxItem.dataset.label ?? ''}: ${formatVal(num)}`;
            },
          },
        },
      };

      const xyScales = {
        x: {
          grid: {
            display: isHorizontal,
            color: this.withAlpha(outlineVariant, 0.3),
          },
          border: { display: false },
          ticks: {
            color: onSurfaceVariant,
            maxRotation: 0,
            autoSkip: true,
            font: {
              family: '"Space Grotesk", ui-sans-serif, system-ui, sans-serif',
              size: 11,
            },
            callback: (val: string | number, idx: number) => {
              if (isHorizontal && isCurrency) {
                return formatCompactAxis(Number(val));
              }
              return labels[idx] ?? String(val);
            },
          },
        },
        y: {
          beginAtZero: true,
          grid: {
            display: !isHorizontal,
            color: this.withAlpha(outlineVariant, 0.3),
          },
          border: { display: false },
          ticks: {
            color: onSurfaceVariant,
            font: {
              family: '"Space Grotesk", ui-sans-serif, system-ui, sans-serif',
              size: 11,
            },
            callback: (val: string | number, idx: number) => {
              if (!isHorizontal && isCurrency) {
                return formatCompactAxis(Number(val));
              }
              if (isHorizontal) {
                return labels[idx] ?? String(val);
              }
              return String(val);
            },
          },
        },
      };

      if (chartType === 'doughnut') {
        const config: ChartConfiguration<'doughnut'> = {
          type: 'doughnut',
          data: {
            labels,
            datasets: rawDatasets.map((ds) => ({
              label: ds.label,
              data: [...ds.data],
              backgroundColor: ds.data.map((_, i) => multiPalette[i % multiPalette.length]),
              borderColor: surfaceContainerLow,
              borderWidth: 3,
              hoverOffset: 6,
            })),
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            animation: reducedMotion ? false : { duration: 420 },
            cutout: '66%',
            plugins: basePlugins,
          },
        };
        this.chartInstance = new Chart(ctx, config);
        return;
      }

      if (chartType === 'line') {
        const config: ChartConfiguration<'line'> = {
          type: 'line',
          data: {
            labels,
            datasets: rawDatasets.map((ds, index) => {
              const color = paletteColors[ds.colorRole ?? 'primary'] ?? multiPalette[index % multiPalette.length];
              return {
                label: ds.label,
                data: [...ds.data],
                borderColor: color,
                backgroundColor: this.withAlpha(color, ds.fillArea ? 0.16 : 0.08),
                fill: Boolean(ds.fillArea),
                tension: 0.35,
                borderWidth: 2.5,
                pointBackgroundColor: color,
                pointBorderColor: surfaceContainerLow,
                pointBorderWidth: 2,
                pointRadius: 3.5,
                pointHoverRadius: 5.5,
              };
            }),
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            animation: reducedMotion ? false : { duration: 420 },
            plugins: basePlugins,
            scales: xyScales,
          },
        };
        this.chartInstance = new Chart(ctx, config);
        return;
      }

      const barConfig: ChartConfiguration<'bar'> = {
        type: 'bar',
        data: {
          labels,
          datasets: rawDatasets.map((ds, index) => {
            const color = paletteColors[ds.colorRole ?? 'primary'] ?? multiPalette[index % multiPalette.length];
            return {
              label: ds.label,
              data: [...ds.data],
              backgroundColor: ds.multiColor
                ? ds.data.map((_, i) => multiPalette[i % multiPalette.length])
                : this.withAlpha(color, 0.88),
              hoverBackgroundColor: ds.multiColor
                ? ds.data.map((_, i) => multiPalette[i % multiPalette.length])
                : color,
              borderRadius: 10,
              borderSkipped: false,
              maxBarThickness: 36,
            };
          }),
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          indexAxis: isHorizontal ? 'y' : 'x',
          animation: reducedMotion ? false : { duration: 420 },
          plugins: basePlugins,
          scales: xyScales,
        },
      };
      this.chartInstance = new Chart(ctx, barConfig);
    });
  }

  private readToken(tokenName: string, fallback: string): string {
    try {
      const value = getComputedStyle(this.document.documentElement)
        .getPropertyValue(tokenName)
        .trim();
      return value || fallback;
    } catch {
      return fallback;
    }
  }

  private withAlpha(hexOrRgb: string, alpha: number): string {
    const clean = hexOrRgb.trim();
    if (clean.startsWith('#')) {
      const hex = clean.slice(1);
      const normalized =
        hex.length === 3
          ? hex
              .split('')
              .map((c) => c + c)
              .join('')
          : hex;
      if (normalized.length === 6) {
        const r = Number.parseInt(normalized.slice(0, 2), 16);
        const g = Number.parseInt(normalized.slice(2, 4), 16);
        const b = Number.parseInt(normalized.slice(4, 6), 16);
        if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) {
          return `rgba(${r}, ${g}, ${b}, ${alpha})`;
        }
      }
    }
    return clean;
  }
}
