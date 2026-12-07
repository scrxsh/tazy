import { TestBed } from '@angular/core/testing';
import { Ventas } from './ventas';
import {
  ClienteRepositoryFake,
  ProductoRepositoryFake,
  VentaRepositoryFake,
  provideAllTazyFakes,
} from '../../testing/repositories.fake';
import { ProductoDto } from '../../core/repositories/catalogo.repository';
import { VentaDto } from '../../core/repositories/ventas.repository';

describe(Ventas, () => {
  it('agrega prendas al carrito, calcula IVA sin duplicar y registra la venta', async () => {
    const camisa = buildSampleProduct(10, 'Camisa Lino Blanca');

    const { ventaFake, clickButtonWithText, getBodyText } = await mountVentas([camisa]);

    await expect.poll(() => getBodyText()).toContain('Camisa Lino Blanca');

    await clickButtonWithText('Agregar');
    await clickButtonWithText('+');

    await expect.poll(() => getBodyText()).toContain('200.000');
    expect(getBodyText()).toContain('38.000');
    expect(getBodyText()).toContain('238.000');

    await clickButtonWithText('Registrar venta');

    await expect
      .poll(() => ventaFake.createdPayloads)
      .toEqual([
        {
          id_cliente: 1,
          id_empleado: 1,
          metodo_pago: 'EFECTIVO',
          detalles: [{ id_producto: 10, cantidad: 2 }],
        },
      ]);
  });

  it('pagina el catálogo del cajero en bloques de 8 prendas y separa el historial paginado', async () => {
    const catalog = Array.from({ length: 12 }, (_, idx) =>
      buildSampleProduct(idx + 1, `Prenda POS ${idx + 1}`)
    );
    const historial: VentaDto[] = Array.from({ length: 12 }, (_, idx) => ({
      id: idx + 1,
      numeroFactura: `FEV-2026-${String(idx + 1).padStart(6, '0')}`,
      fechaVenta: '2026-12-05T10:00:00',
      subtotal: 100000,
      totalIva: 19000,
      totalPagado: 119000,
      metodoPago: 'EFECTIVO',
      estado: 'COMPLETADA',
      clienteId: 1,
      clienteNombre: `Cliente Venta ${idx + 1}`,
      clienteDocumento: 10530001,
      empleadoId: 1,
      empleadoNombre: 'Luis Vendedor',
      detalles: [],
    }));

    const { getBodyText } = await mountVentas(catalog, historial);

    await expect.poll(() => getBodyText()).toContain('Prenda POS 1');
    expect(getBodyText()).not.toContain('Prenda POS 12');

    const nextCatalogBtn = document.querySelector(
      'button[aria-label="Página siguiente"]'
    ) as HTMLButtonElement;
    nextCatalogBtn.click();

    await expect.poll(() => getBodyText()).toContain('Prenda POS 12');

    const histTab = Array.from(document.querySelectorAll('[role="tab"]')).find((t) =>
      t.textContent?.includes('Historial de ventas')
    ) as HTMLButtonElement;
    histTab.click();

    await expect.poll(() => getBodyText()).toContain('FEV-2026-000001');
    expect(getBodyText()).not.toContain('FEV-2026-000012');

    const nextHistBtn = document.querySelector(
      'button[aria-label="Página siguiente"]'
    ) as HTMLButtonElement;
    nextHistBtn.click();

    await expect.poll(() => getBodyText()).toContain('FEV-2026-000012');
  });
});

function buildSampleProduct(id: number, nombre: string): ProductoDto {
  return {
    id,
    sku: `SKU-${id}`,
    nombre,
    color: 'Blanco',
    descripcion: null,
    precio: 100000,
    pIva: 0.19,
    precioFinal: 119000,
    stock: 15,
    stockMinimo: 2,
    stockBajo: false,
    tipo: 'Camisa',
    talla: 'M',
    imgPrenda: '',
    imagenUrl: null,
    idProveedor: null,
    nombreProveedor: null,
    activo: true,
  };
}

async function mountVentas(productos: ProductoDto[], ventas: VentaDto[] = []) {
  TestBed.configureTestingModule({
    imports: [Ventas],
    providers: [...provideAllTazyFakes()],
  });

  TestBed.inject(ProductoRepositoryFake).configure(productos);
  TestBed.inject(VentaRepositoryFake).configure(ventas);
  TestBed.inject(ClienteRepositoryFake).configure([
    {
      id: 1,
      nombre: 'Ana Cliente',
      n_documento: 10530001,
      email: 'ana@correo.com',
      telefono: '3101234567',
      direccion: 'Chiquinquirá',
      activo: true,
    },
  ]);

  const ventaFake = TestBed.inject(VentaRepositoryFake);
  TestBed.createComponent(Ventas);

  const findButton = (text: string) =>
    Array.from(document.querySelectorAll('button')).find((b) =>
      b.textContent?.trim().includes(text)
    );

  await expect.poll(() => findButton('Registrar venta')).toBeDefined();

  return {
    ventaFake,
    getBodyText: () => document.body.textContent ?? '',
    clickButtonWithText: async (text: string) => {
      await expect.poll(() => findButton(text)).toBeDefined();
      findButton(text)!.click();
    },
  };
}
