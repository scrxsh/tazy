import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Tienda } from './tienda';
import {
  AuthServiceFake,
  ProductoRepositoryFake,
  buildTestUser,
  provideAllTazyFakes,
} from '../../testing/repositories.fake';
import { ProductoDto } from '../../core/repositories/catalogo.repository';

describe(Tienda, () => {
  it('permite explorar productos como Invitado sin registro y mantiene los filtros ocultos por defecto', async () => {
    const { getBodyText } = mountTienda({
      user: null,
      token: null,
      productos: [buildProduct(1, 'Chaqueta Bomber Negra', 'Chaqueta', 'M', 149000)],
    });

    await expect.poll(() => getBodyText()).toContain('Chaqueta Bomber Negra');
    expect(getBodyText()).toContain('Modo Invitado');
    expect(getBodyText()).toContain('Ingresar');
    expect(document.querySelector('#tienda-filtros-panel')).toBeNull();

    const filterBtn = Array.from(document.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Filtrar')
    ) as HTMLButtonElement;
    filterBtn.click();

    await expect.poll(() => document.querySelector('#tienda-filtros-panel')).not.toBeNull();

    const addBtn = Array.from(document.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Agregar')
    ) as HTMLButtonElement;
    addBtn.click();

    await expect.poll(() => document.querySelector('button[aria-label="Abrir bolsa de compras"]')?.textContent ?? '').toContain('1');
  });

  it('muestra perfil de Cliente autenticado sin acceso al panel administrativo', async () => {
    const { getBodyText } = mountTienda({
      user: buildTestUser({ username: 'laura_cliente', roles: ['CLIENTE'] }),
      token: 'jwt-cliente',
      productos: [buildProduct(2, 'Jean Cargo Azul', 'Jean', '32', 129000)],
    });

    await expect.poll(() => getBodyText()).toContain('laura_cliente');
    expect(getBodyText()).toContain('Cuenta Cliente activa');
    expect(getBodyText()).not.toContain('Ir al panel');
  });
});

function buildProduct(
  id: number,
  nombre: string,
  tipo: string,
  talla: string,
  precioFinal: number
): ProductoDto {
  return {
    id,
    sku: `TZ-${id}`,
    nombre,
    color: 'Negro',
    descripcion: 'Prenda de colección urbana.',
    precio: Math.round(precioFinal / 1.19),
    pIva: 0.19,
    precioFinal,
    stock: 8,
    stockMinimo: 2,
    stockBajo: false,
    tipo,
    talla,
    imgPrenda: '',
    imagenUrl: null,
    idProveedor: null,
    nombreProveedor: null,
    activo: true,
  };
}

function mountTienda(opts: {
  user: ReturnType<typeof buildTestUser> | null;
  token: string | null;
  productos: ProductoDto[];
}) {
  TestBed.configureTestingModule({
    imports: [Tienda],
    providers: [provideRouter([]), ...provideAllTazyFakes()],
  });

  TestBed.inject(AuthServiceFake).configure({ user: opts.user, token: opts.token });
  TestBed.inject(ProductoRepositoryFake).configure(opts.productos);

  TestBed.createComponent(Tienda);

  return {
    getBodyText: () => document.body.textContent ?? '',
  };
}
