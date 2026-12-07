import { TestBed } from '@angular/core/testing';
import { Reportes } from './reportes';
import { VentaRepositoryFake, provideAllTazyFakes } from '../../testing/repositories.fake';
import { VentaDto } from '../../core/repositories/ventas.repository';

describe(Reportes, () => {
  it('calcula totales de ventas completadas excluyendo anuladas', async () => {
    TestBed.configureTestingModule({
      imports: [Reportes],
      providers: [...provideAllTazyFakes()],
    });

    TestBed.inject(VentaRepositoryFake).configure([
      {
        id: 1,
        numeroFactura: 'FEV-2026-000001',
        fechaVenta: '2026-12-04T10:00:00',
        subtotal: 100000,
        totalIva: 19000,
        totalPagado: 119000,
        metodoPago: 'EFECTIVO',
        estado: 'COMPLETADA',
        clienteId: 1,
        clienteNombre: 'Ana',
        clienteDocumento: 1053001,
        empleadoId: 1,
        empleadoNombre: 'Luis',
        detalles: [],
      },
      {
        id: 2,
        numeroFactura: 'FEV-2026-000002',
        fechaVenta: '2026-12-04T11:00:00',
        subtotal: 50000,
        totalIva: 9500,
        totalPagado: 59500,
        metodoPago: 'TARJETA',
        estado: 'ANULADA',
        clienteId: 1,
        clienteNombre: 'Ana',
        clienteDocumento: 1053001,
        empleadoId: 1,
        empleadoNombre: 'Luis',
        detalles: [],
      },
    ]);

    TestBed.createComponent(Reportes);

    await expect.poll(() => document.body.textContent ?? '').toContain('FEV-2026-000001');
    expect(document.body.textContent).toContain('119.000');
    expect(document.body.textContent).toContain('1 facturas activas');
  });

  it('pagina el reporte de facturas y filtra localmente por factura o cliente', async () => {
    const sample: VentaDto[] = Array.from({ length: 12 }, (_, idx) => ({
      id: idx + 1,
      numeroFactura: `FEV-2026-${String(idx + 1).padStart(6, '0')}`,
      fechaVenta: '2026-12-05T10:00:00',
      subtotal: 100000,
      totalIva: 19000,
      totalPagado: 119000,
      metodoPago: 'NEQUI',
      estado: 'COMPLETADA',
      clienteId: 1,
      clienteNombre: idx === 11 ? 'Cliente Especial Doce' : `Cliente ${idx + 1}`,
      clienteDocumento: 1053001,
      empleadoId: 1,
      empleadoNombre: 'Luis',
      detalles: [],
    }));

    TestBed.configureTestingModule({
      imports: [Reportes],
      providers: [...provideAllTazyFakes()],
    });
    TestBed.inject(VentaRepositoryFake).configure(sample);
    TestBed.createComponent(Reportes);

    await expect.poll(() => document.body.textContent ?? '').toContain('FEV-2026-000001');
    expect(document.body.textContent ?? '').not.toContain('FEV-2026-000012');

    const nextBtn = document.querySelector('button[aria-label="Página siguiente"]') as HTMLButtonElement;
    nextBtn.click();

    await expect.poll(() => document.body.textContent ?? '').toContain('FEV-2026-000012');

    const searchInput = document.querySelector('#rep-q') as HTMLInputElement;
    searchInput.value = 'Especial Doce';
    searchInput.dispatchEvent(new Event('input'));

    await expect.poll(() => document.body.textContent ?? '').toContain('Cliente Especial Doce');
    expect(document.body.textContent ?? '').not.toContain('FEV-2026-000001');
  });

  it('muestra la pestaña Impuestos y DIAN con IVA real, retenciones estimadas y roadmap DIAN', async () => {
    TestBed.configureTestingModule({
      imports: [Reportes],
      providers: [...provideAllTazyFakes()],
    });

    TestBed.inject(VentaRepositoryFake).configure([
      {
        id: 1,
        numeroFactura: 'FEV-2026-000001',
        fechaVenta: '2026-12-04T10:00:00',
        subtotal: 100000,
        totalIva: 19000,
        totalPagado: 119000,
        metodoPago: 'EFECTIVO',
        estado: 'COMPLETADA',
        clienteId: 1,
        clienteNombre: 'Ana',
        clienteDocumento: 1053001,
        empleadoId: 1,
        empleadoNombre: 'Luis',
        detalles: [],
      },
    ]);

    TestBed.createComponent(Reportes);
    await expect.poll(() => document.body.textContent ?? '').toContain('FEV-2026-000001');

    const taxTab = Array.from(document.querySelectorAll('[role="tab"]')).find((t) =>
      t.textContent?.includes('Impuestos y DIAN')
    ) as HTMLButtonElement;
    taxTab.click();

    await expect.poll(() => document.body.textContent ?? '').toContain('IVA Generado (Real)');
    const text = document.body.textContent ?? '';
    expect(text).toContain('19.000');
    expect(text).toContain('Retención en la Fuente');
    expect(text).toContain('ICA Municipal');
    expect(text).toContain('Integración oficial DIAN desde Backend');
  });
});
