import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { EstadoVenta, VentaDto, VentaRepository } from '../../core/repositories/ventas.repository';
import { ToastService } from '../../core/ui/toast.service';
import { extractApiError, formatCop } from '../../core/utils/format.utils';
import { M3Chart, M3ChartDataset } from '../../shared/ui/m3-chart/m3-chart';
import { M3Paginator } from '../../shared/ui/m3-paginator/m3-paginator';

type ReportesTab = 'ventas' | 'impuestos';

export interface TaxLineItem {
  id: string;
  nombre: string;
  base: number;
  tarifaLabel: string;
  valor: number;
  fuente: 'Real factura' | 'Estimado · DIAN próximamente';
}

@Component({
  selector: 'app-reportes',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, DatePipe, M3Paginator, M3Chart],
  templateUrl: './reportes.html',
  styleUrl: './reportes.css',
})
export class Reportes implements OnInit {
  private readonly ventaRepo = inject(VentaRepository);
  private readonly toast = inject(ToastService);

  protected readonly activeTab = signal<ReportesTab>('ventas');
  protected readonly ventas = signal<VentaDto[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly downloadingId = signal<number | null>(null);

  protected readonly desde = signal('');
  protected readonly hasta = signal('');
  protected readonly estado = signal<EstadoVenta | ''>('');
  protected readonly filtroTexto = signal('');
  protected readonly page = signal(1);
  protected readonly pageSize = signal(10);

  // Tasas configurables para simulación tributaria previa a integración DIAN backend
  protected readonly tasaReteFuente = signal<number>(2.5);
  protected readonly tasaIcaPorMil = signal<number>(4.14);
  protected readonly tasaReteIva = signal<number>(15);
  protected readonly tasaInc = signal<number>(0);
  protected readonly tasaProvisionRenta = signal<number>(3.5);

  protected readonly formatCop = formatCop;

  protected readonly dianRoadmapItems = [
    {
      title: 'Facturación Electrónica UBL 2.1 y CUFE',
      detail: 'Firma XML, validación previa ante DIAN y estado de aceptación en línea.',
      icon: 'verified_user',
    },
    {
      title: 'Certificados de Retención en la Fuente e ICA',
      detail: 'Generación automática bimestral y anual para clientes y proveedores.',
      icon: 'description',
    },
    {
      title: 'Borrador Formularios 300 (IVA) y 350 (ReteFuente)',
      detail: 'Conciliación automática de IVA generado vs. descontable y retenciones practicadas.',
      icon: 'account_balance',
    },
    {
      title: 'Exportación Información Exógena (Medios Magnéticos)',
      detail: 'Formatos 1007 y 1001 listos desde base transaccional del backend.',
      icon: 'folder_zip',
    },
  ] as const;

  protected readonly ventasFiltradas = computed(() => {
    const q = this.filtroTexto().trim().toLowerCase();
    if (!q) return this.ventas();
    return this.ventas().filter(
      (v) =>
        v.numeroFactura.toLowerCase().includes(q) ||
        v.clienteNombre.toLowerCase().includes(q) ||
        v.empleadoNombre.toLowerCase().includes(q) ||
        v.metodoPago.toLowerCase().includes(q)
    );
  });

  protected readonly ventasPaginadas = computed(() => {
    const size = this.pageSize();
    const totalPages = Math.max(1, Math.ceil(this.ventasFiltradas().length / size));
    const current = Math.min(this.page(), totalPages);
    const start = (current - 1) * size;
    return this.ventasFiltradas().slice(start, start + size);
  });

  protected readonly resumen = computed(() => {
    const completadas = this.ventas().filter((v) => v.estado === 'COMPLETADA');
    const subtotal = completadas.reduce((acc, v) => acc + v.subtotal, 0);
    const totalIva = completadas.reduce((acc, v) => acc + v.totalIva, 0);
    const total = completadas.reduce((acc, v) => acc + v.totalPagado, 0);
    return {
      cantidadCompletadas: completadas.length,
      cantidadAnuladas: this.ventas().length - completadas.length,
      subtotal,
      totalIva,
      total,
    };
  });

  protected readonly resumenImpuestos = computed(() => {
    const base = this.resumen().subtotal;
    const ivaReal = this.resumen().totalIva;

    const reteFuente = Math.round(base * (Math.max(0, this.tasaReteFuente()) / 100));
    const reteIva = Math.round(ivaReal * (Math.max(0, this.tasaReteIva()) / 100));
    const ica = Math.round(base * (Math.max(0, this.tasaIcaPorMil()) / 1000));
    const inc = Math.round(base * (Math.max(0, this.tasaInc()) / 100));
    const provisionRenta = Math.round(base * (Math.max(0, this.tasaProvisionRenta()) / 100));

    const retencionesTotales = reteFuente + reteIva;
    const cargaTotalEstimada = ivaReal + retencionesTotales + ica + inc + provisionRenta;
    const tasaEfectiva = base > 0 ? (cargaTotalEstimada / base) * 100 : 0;

    const lineas: TaxLineItem[] = [
      {
        id: 'iva',
        nombre: 'IVA Generado (Facturas POS)',
        base,
        tarifaLabel: base > 0 ? `${((ivaReal / base) * 100).toFixed(1)}% prom.` : '19.0%',
        valor: ivaReal,
        fuente: 'Real factura',
      },
      {
        id: 'retefuente',
        nombre: 'Retención en la Fuente (Compras / Ventas)',
        base,
        tarifaLabel: `${this.tasaReteFuente().toFixed(2)}%`,
        valor: reteFuente,
        fuente: 'Estimado · DIAN próximamente',
      },
      {
        id: 'reteiva',
        nombre: 'ReteIVA (Sobre IVA generado)',
        base: ivaReal,
        tarifaLabel: `${this.tasaReteIva().toFixed(1)}%`,
        valor: reteIva,
        fuente: 'Estimado · DIAN próximamente',
      },
      {
        id: 'ica',
        nombre: 'ICA Municipal (Industria y Comercio)',
        base,
        tarifaLabel: `${this.tasaIcaPorMil().toFixed(2)}‰`,
        valor: ica,
        fuente: 'Estimado · DIAN próximamente',
      },
      {
        id: 'inc',
        nombre: 'Impuesto Nacional al Consumo (INC)',
        base,
        tarifaLabel: `${this.tasaInc().toFixed(2)}%`,
        valor: inc,
        fuente: 'Estimado · DIAN próximamente',
      },
      {
        id: 'renta',
        nombre: 'Provisión Autorretención / Renta',
        base,
        tarifaLabel: `${this.tasaProvisionRenta().toFixed(2)}%`,
        valor: provisionRenta,
        fuente: 'Estimado · DIAN próximamente',
      },
    ];

    return {
      base,
      ivaReal,
      reteFuente,
      reteIva,
      retencionesTotales,
      ica,
      inc,
      provisionRenta,
      cargaTotalEstimada,
      tasaEfectiva,
      lineas,
    };
  });

  protected readonly taxChart = computed<{
    labels: string[];
    datasets: M3ChartDataset[];
  }>(() => {
    const active = this.resumenImpuestos().lineas.filter((l) => l.valor > 0);
    if (active.length === 0) {
      return { labels: [], datasets: [] };
    }
    return {
      labels: active.map((l) => l.nombre.replace(/\s*\(.*\)/, '')),
      datasets: [
        {
          label: 'Valor tributario (COP)',
          data: active.map((l) => l.valor),
          multiColor: true,
        },
      ],
    };
  });

  ngOnInit(): void {
    this.buscar();
  }

  protected setFiltroTexto(value: string): void {
    this.filtroTexto.set(value);
    this.page.set(1);
  }

  protected onPageSizeChange(size: number): void {
    this.pageSize.set(size);
    this.page.set(1);
  }

  protected restablecerTasas(): void {
    this.tasaReteFuente.set(2.5);
    this.tasaIcaPorMil.set(4.14);
    this.tasaReteIva.set(15);
    this.tasaInc.set(0);
    this.tasaProvisionRenta.set(3.5);
  }

  protected buscar(): void {
    this.loading.set(true);
    this.error.set(null);
    this.ventaRepo
      .listar({
        desde: this.desde() || undefined,
        hasta: this.hasta() || undefined,
        estado: this.estado(),
      })
      .subscribe({
        next: (list) => {
          this.ventas.set(list);
          this.page.set(1);
          this.loading.set(false);
        },
        error: (err) => {
          this.error.set(extractApiError(err, 'No se pudieron consultar los reportes de ventas'));
          this.loading.set(false);
        },
      });
  }

  protected exportarCsv(): void {
    const rows = this.ventasFiltradas();
    if (rows.length === 0) {
      this.toast.show('No hay registros para exportar', 'info');
      return;
    }
    const headers = ['Factura', 'Fecha', 'Cliente', 'Documento', 'Vendedor', 'MetodoPago', 'Estado', 'Subtotal', 'IVA', 'Total'];
    const csvLines = [
      headers.join(','),
      ...rows.map((v) =>
        [
          v.numeroFactura,
          v.fechaVenta,
          `"${v.clienteNombre.replaceAll('"', '""')}"`,
          v.clienteDocumento,
          `"${v.empleadoNombre.replaceAll('"', '""')}"`,
          v.metodoPago,
          v.estado,
          v.subtotal.toFixed(2),
          v.totalIva.toFixed(2),
          v.totalPagado.toFixed(2),
        ].join(',')
      ),
    ];
    this.downloadCsv(csvLines.join('\n'), 'reporte-ventas-tazy.csv');
  }

  protected exportarCsvImpuestos(): void {
    const tax = this.resumenImpuestos();
    if (tax.base <= 0 && tax.ivaReal <= 0) {
      this.toast.show('No hay base gravable en el periodo para exportar impuestos', 'info');
      return;
    }
    const headers = ['Impuesto', 'BaseGravable', 'Tarifa', 'ValorCOP', 'Fuente'];
    const csvLines = [
      headers.join(','),
      ...tax.lineas.map((l) =>
        [
          `"${l.nombre.replaceAll('"', '""')}"`,
          l.base.toFixed(2),
          `"${l.tarifaLabel}"`,
          l.valor.toFixed(2),
          `"${l.fuente}"`,
        ].join(',')
      ),
    ];
    this.downloadCsv(csvLines.join('\n'), 'reporte-impuestos-dian-tazy.csv');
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
        this.toast.show(extractApiError(err, 'No se pudo descargar la factura PDF'), 'error');
        this.downloadingId.set(null);
      },
    });
  }

  private downloadCsv(content: string, filename: string): void {
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }
}
