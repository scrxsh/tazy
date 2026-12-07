import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Dashboard } from './dashboard';
import {
  DashboardRepositoryFake,
  VentaRepositoryFake,
  provideAllTazyFakes,
} from '../../testing/repositories.fake';

describe(Dashboard, () => {
  it('renderiza metricas y alertas de stock bajo desde el repositorio', async () => {
    TestBed.configureTestingModule({
      imports: [Dashboard],
      providers: [provideRouter([]), ...provideAllTazyFakes()],
    });

    TestBed.createComponent(Dashboard);

    await expect.poll(() => document.body.textContent ?? '').toContain('Jean Slim Azul');
    expect(document.body.textContent).toContain('1.500.000');
  });

  it('renderiza lienzos Chart.js M3 cuando existen ventas y productos destacados', async () => {
    TestBed.configureTestingModule({
      imports: [Dashboard],
      providers: [provideRouter([]), ...provideAllTazyFakes()],
    });

    TestBed.inject(VentaRepositoryFake).configure([
      {
        id: 1,
        numeroFactura: 'FEV-2026-000001',
        fechaVenta: '2026-12-04T10:30:00',
        subtotal: 100000,
        totalIva: 19000,
        totalPagado: 119000,
        metodoPago: 'NEQUI',
        estado: 'COMPLETADA',
        clienteId: 1,
        clienteNombre: 'Ana Cliente',
        clienteDocumento: 10530001,
        empleadoId: 1,
        empleadoNombre: 'Luis Vendedor',
        detalles: [],
      },
    ]);

    TestBed.inject(DashboardRepositoryFake).configure({
      ventasTotales: 1,
      ventasHoy: 1,
      ingresosTotales: 119000,
      ingresosMes: 119000,
      clientesActivos: 4,
      productosActivos: 12,
      stockBajoCount: 0,
      productosStockBajo: [],
      ultimasVentas: [],
      topProductos: [
        { productoId: 1, nombre: 'Chaqueta Denim', sku: 'CHA-01', unidadesVendidas: 6, ingresos: 714000 },
      ],
    });

    TestBed.createComponent(Dashboard);

    await expect.poll(() => document.querySelectorAll('canvas').length).toBe(3);
  });
});
