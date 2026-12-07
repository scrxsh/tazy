import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { EstadoVenta, VentaDto, VentaRepository } from '../../core/repositories/ventas.repository';
import { ToastService } from '../../core/ui/toast.service';
import { extractApiError, formatCop } from '../../core/utils/format.utils';
import { M3Paginator } from '../../shared/ui/m3-paginator/m3-paginator';

@Component({
  selector: 'app-reportes',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, DatePipe, M3Paginator],
  templateUrl: './reportes.html',
  styleUrl: './reportes.css',
})
export class Reportes implements OnInit {
  private readonly ventaRepo = inject(VentaRepository);
  private readonly toast = inject(ToastService);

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

  protected readonly formatCop = formatCop;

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
    const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'reporte-ventas-tazy.csv';
    a.click();
    URL.revokeObjectURL(url);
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
}
