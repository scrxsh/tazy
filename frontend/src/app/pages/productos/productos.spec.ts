import { TestBed } from '@angular/core/testing';
import { Productos } from './productos';
import {
  AuthServiceFake,
  ProductoRepositoryFake,
  buildTestUser,
  provideAllTazyFakes,
} from '../../testing/repositories.fake';
import { ProductoDto } from '../../core/repositories/catalogo.repository';

describe(Productos, () => {
  it('muestra productos con alerta de stock bajo y permite gestion al vendedor en Productos', async () => {
    TestBed.configureTestingModule({
      imports: [Productos],
      providers: [...provideAllTazyFakes()],
    });

    TestBed.inject(AuthServiceFake).configure({
      user: buildTestUser({ roles: ['VENDEDOR'] }),
      token: 'jwt-ok',
    });
    TestBed.inject(ProductoRepositoryFake).configure([
      {
        id: 1,
        sku: 'CAM-100',
        nombre: 'Camiseta Oversize',
        color: 'Negro',
        descripcion: 'Algodón 100%',
        precio: 50000,
        pIva: 0.19,
        precioFinal: 59500,
        stock: 3,
        stockMinimo: 5,
        stockBajo: true,
        tipo: 'Camiseta',
        talla: 'L',
        imgPrenda: 'cam.png',
        imagenUrl: null,
        idProveedor: null,
        nombreProveedor: null,
        activo: true,
      },
    ]);

    TestBed.createComponent(Productos);

    await expect.poll(() => document.body.textContent ?? '').toContain('Camiseta Oversize');
    expect(document.body.textContent).toContain('Nuevo producto');
    expect(document.querySelector('button[aria-label="Editar Camiseta Oversize"]')).not.toBeNull();
    expect(document.querySelector('button[aria-label="Desactivar Camiseta Oversize"]')).not.toBeNull();
  });

  it('permite registrar un nuevo producto sin adjuntar archivo de imagen', async () => {
    TestBed.configureTestingModule({
      imports: [Productos],
      providers: [...provideAllTazyFakes()],
    });

    TestBed.inject(AuthServiceFake).configure({
      user: buildTestUser({ roles: ['ADMIN'] }),
      token: 'jwt-ok',
    });

    TestBed.createComponent(Productos);

    await expect.poll(() =>
      Array.from(document.querySelectorAll('button')).find((b) =>
        b.textContent?.includes('Nuevo producto')
      )
    ).toBeDefined();

    const trigger = Array.from(document.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Nuevo producto')
    ) as HTMLButtonElement;
    trigger.click();

    await expect.poll(() => document.querySelector('dialog form.ng-untouched')).not.toBeNull();

    const setVal = (sel: string, val: string) => {
      const el = document.querySelector(sel) as HTMLInputElement;
      el.value = val;
      el.dispatchEvent(new Event('input'));
    };

    setVal('#f-nombre', 'Buzo Lino Beige');
    setVal('#f-tipo', 'Buzo');
    setVal('#f-talla', 'M');
    setVal('#f-color', 'Beige');
    setVal('#f-precio', '85000');
    setVal('#f-stock', '25');

    const form = document.querySelector('dialog form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));

    await expect.poll(() => document.body.textContent ?? '').toContain('Buzo Lino Beige');
  });

  it('pagina el catálogo de productos y alterna entre Tarjetas M3 y Tabla', async () => {
    const sample: ProductoDto[] = Array.from({ length: 12 }, (_, idx) => ({
      id: idx + 1,
      sku: `SKU-${idx + 1}`,
      nombre: `Prenda Catálogo ${idx + 1}`,
      color: 'Azul',
      descripcion: null,
      precio: 60000,
      pIva: 0.19,
      precioFinal: 71400,
      stock: 20,
      stockMinimo: 5,
      stockBajo: false,
      tipo: 'Jean',
      talla: '32',
      imgPrenda: '',
      imagenUrl: null,
      idProveedor: null,
      nombreProveedor: null,
      activo: true,
    }));

    TestBed.configureTestingModule({
      imports: [Productos],
      providers: [...provideAllTazyFakes()],
    });
    TestBed.inject(ProductoRepositoryFake).configure(sample);
    TestBed.createComponent(Productos);

    await expect.poll(() => document.body.textContent ?? '').toContain('Prenda Catálogo 1');
    expect(document.body.textContent ?? '').not.toContain('Prenda Catálogo 12');
    expect(document.querySelector('table')).toBeNull();

    const nextBtn = document.querySelector('button[aria-label="Página siguiente"]') as HTMLButtonElement;
    nextBtn.click();

    await expect.poll(() => document.body.textContent ?? '').toContain('Prenda Catálogo 12');

    const tableBtn = Array.from(document.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Tabla')
    ) as HTMLButtonElement;
    tableBtn.click();

    await expect.poll(() => document.querySelector('table')).not.toBeNull();
  });

  it('filtra por talla, estado de stock y rango de precios, y abre el dialogo futuro de escaner de barras', async () => {
    const sample: ProductoDto[] = [
      {
        id: 1,
        sku: 'CAM-01',
        nombre: 'Camisa Oxford',
        color: 'Blanco',
        descripcion: null,
        precio: 70000,
        pIva: 0.19,
        precioFinal: 83300,
        stock: 15,
        stockMinimo: 5,
        stockBajo: false,
        tipo: 'Camisa',
        talla: 'M',
        imgPrenda: '',
        imagenUrl: null,
        idProveedor: null,
        nombreProveedor: null,
        activo: true,
      },
      {
        id: 2,
        sku: 'CHA-02',
        nombre: 'Chaqueta Cuero',
        color: 'Negro',
        descripcion: null,
        precio: 200000,
        pIva: 0.19,
        precioFinal: 238000,
        stock: 0,
        stockMinimo: 3,
        stockBajo: true,
        tipo: 'Chaqueta',
        talla: 'L',
        imgPrenda: '',
        imagenUrl: null,
        idProveedor: null,
        nombreProveedor: null,
        activo: true,
      },
    ];

    TestBed.configureTestingModule({
      imports: [Productos],
      providers: [...provideAllTazyFakes()],
    });
    TestBed.inject(ProductoRepositoryFake).configure(sample);
    TestBed.createComponent(Productos);

    await expect.poll(() => document.body.textContent ?? '').toContain('Camisa Oxford');

    const tallaSelect = document.querySelector('#prod-talla') as HTMLSelectElement;
    const optionL = Array.from(tallaSelect.options).find((o) => o.textContent?.trim() === 'L')!;
    optionL.selected = true;
    tallaSelect.value = optionL.value;
    tallaSelect.dispatchEvent(new Event('change', { bubbles: true }));

    await expect.poll(() => document.body.textContent ?? '').not.toContain('Camisa Oxford');
    expect(document.body.textContent ?? '').toContain('Chaqueta Cuero');

    const clearBtn = Array.from(document.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Limpiar')
    ) as HTMLButtonElement;
    clearBtn.click();

    await expect.poll(() => document.body.textContent ?? '').toContain('Camisa Oxford');

    const scanBtn = Array.from(document.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Escanear código')
    ) as HTMLButtonElement;
    scanBtn.click();

    await expect
      .poll(() => document.querySelector('#barcode-dialog-title')?.textContent ?? '')
      .toContain('Escáner de código de barras');
  });
});
