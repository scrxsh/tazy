import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Dashboard } from './dashboard';
import {
  ClienteRepositoryFake,
  DashboardRepositoryFake,
  EmpleadoRepositoryFake,
  ProductoRepositoryFake,
  ProveedorRepositoryFake,
  VentaRepositoryFake,
  provideAllTazyFakes,
} from '../../testing/repositories.fake';

describe(Dashboard, () => {
  it('renderiza metricas BI, alertas de stock bajo y entidades relevantes desde los repositorios', async () => {
    TestBed.configureTestingModule({
      imports: [Dashboard],
      providers: [provideRouter([]), ...provideAllTazyFakes()],
    });

    TestBed.inject(ProveedorRepositoryFake).configure([
      {
        id: 1,
        nombreEmpresa: 'Textiles Bogotá SAS',
        nit: '900123456-7',
        encargado: 'Carlos Ruiz',
        telefono: '3112223344',
        correo: 'carlos@textiles.com',
        direccion: 'Zona Industrial',
        activo: true,
      },
    ]);

    TestBed.createComponent(Dashboard);

    await expect.poll(() => document.body.textContent ?? '').toContain('Jean Slim Azul');
    expect(document.body.textContent).toContain('1.500.000');
    expect(document.body.textContent).toContain('Ticket promedio (AOV)');
    expect(document.body.textContent).toContain('Clientes más relevantes');
    expect(document.body.textContent).toContain('Proveedores más relevantes');
    expect(document.body.textContent).toContain('Empleados más relevantes');
    expect(document.body.textContent).toContain('Textiles Bogotá SAS');
  });

  it('renderiza lienzos Chart.js BI y permite filtrar por metodo de pago', async () => {
    TestBed.configureTestingModule({
      imports: [Dashboard],
      providers: [provideRouter([]), ...provideAllTazyFakes()],
    });

    TestBed.inject(ProductoRepositoryFake).configure([
      {
        id: 1,
        sku: 'CHA-01',
        nombre: 'Chaqueta Denim',
        color: 'Azul',
        descripcion: null,
        precio: 100000,
        pIva: 0.19,
        precioFinal: 119000,
        stock: 10,
        stockMinimo: 2,
        stockBajo: false,
        tipo: 'Chaqueta',
        talla: 'M',
        imgPrenda: '',
        imagenUrl: null,
        idProveedor: 1,
        nombreProveedor: 'Textiles Bogotá SAS',
        activo: true,
      },
    ]);

    TestBed.inject(ClienteRepositoryFake).configure([
      {
        id: 1,
        nombre: 'Ana Cliente',
        n_documento: 10530001,
        email: 'ana@correo.com',
        telefono: '3101112233',
        direccion: 'Centro',
        activo: true,
      },
    ]);

    TestBed.inject(EmpleadoRepositoryFake).configure([
      {
        id: 1,
        nombre: 'Luis Vendedor',
        n_documento: 10530002,
        email: 'luis@tazy.local',
        telefono: '3104445566',
        direccion: 'Centro',
        cargo: 'Asesor Senior',
        activo: true,
      },
    ]);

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
        detalles: [
          {
            id: 1,
            productoId: 1,
            productoSku: 'CHA-01',
            productoNombre: 'Chaqueta Denim',
            cantidad: 2,
            precioBaseUnitario: 50000,
            pIvaAplicado: 0.19,
            precioUnitario: 59500,
            valorIva: 19000,
            subtotal: 119000,
          },
        ],
      },
      {
        id: 2,
        numeroFactura: 'FEV-2026-000002',
        fechaVenta: '2026-12-05T15:00:00',
        subtotal: 200000,
        totalIva: 38000,
        totalPagado: 238000,
        metodoPago: 'EFECTIVO',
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
      ventasTotales: 2,
      ventasHoy: 1,
      ingresosTotales: 357000,
      ingresosMes: 357000,
      clientesActivos: 4,
      productosActivos: 12,
      stockBajoCount: 0,
      productosStockBajo: [],
      ultimasVentas: [],
      topProductos: [
        { productoId: 1, nombre: 'Chaqueta Denim', sku: 'CHA-01', unidadesVendidas: 2, ingresos: 119000 },
      ],
    });

    TestBed.createComponent(Dashboard);

    await expect.poll(() => document.querySelectorAll('canvas').length).toBe(5);
    expect(document.body.textContent).toContain('357.000');
    expect(document.body.textContent).toContain('178.500');
    expect(document.body.textContent).toContain('Balance fiscal y mix de tallas');
    expect(document.body.textContent).toContain('238.000');
    expect(document.body.textContent).toContain('Talla M');
    expect(document.body.textContent).toContain('10 uds');

    const methodSelect = document.querySelector('#bi-metodo') as HTMLSelectElement;
    const nequiOption = Array.from(methodSelect.options).find((o) => o.textContent?.trim() === 'Nequi')!;
    nequiOption.selected = true;
    methodSelect.value = nequiOption.value;
    methodSelect.dispatchEvent(new Event('change', { bubbles: true }));

    await expect.poll(() => document.body.textContent ?? '').not.toContain('FEV-2026-000002');
    expect(document.body.textContent ?? '').toContain('FEV-2026-000001');
  });
});
