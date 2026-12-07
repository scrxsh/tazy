import { TestBed } from '@angular/core/testing';
import { Usuarios } from './usuarios';
import {
  AuthServiceFake,
  ClienteRepositoryFake,
  buildTestUser,
  provideAllTazyFakes,
} from '../../testing/repositories.fake';
import { ClienteDto } from '../../core/repositories/personas.repository';

describe(Usuarios, () => {
  it('renderiza clientes en tarjetas Material 3 por defecto, permite cambiar a tabla y pagina correctamente', async () => {
    const sample: ClienteDto[] = Array.from({ length: 12 }, (_, idx) => ({
      id: idx + 1,
      nombre: `Cliente ${idx + 1}`,
      n_documento: 10530000 + idx,
      email: `cliente${idx + 1}@correo.com`,
      telefono: '3101234567',
      direccion: 'Chiquinquirá',
      activo: true,
    }));

    const { getBodyText, clickNextPage } = mountUsuarios({ clientes: sample, roles: ['ADMIN'] });

    await expect.poll(() => getBodyText()).toContain('Cliente 1');
    expect(getBodyText()).toContain('CC 10530000');
    expect(document.querySelector('article h2')).not.toBeNull();
    expect(document.querySelector('table')).toBeNull();
    expect(getBodyText()).not.toContain('Cliente 12');

    clickNextPage();
    await expect.poll(() => getBodyText()).toContain('Cliente 12');

    const tableBtn = Array.from(document.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Tabla')
    ) as HTMLButtonElement;
    tableBtn.click();

    await expect.poll(() => document.querySelector('table')).not.toBeNull();
  });

  it('oculta Empleados, Cuentas y acciones de edicion para un vendedor', async () => {
    const { getTabLabels, getBodyText } = mountUsuarios({
      clientes: [
        {
          id: 1,
          nombre: 'Laura Gomez',
          n_documento: 10539999,
          email: 'laura@correo.com',
          telefono: '3109998877',
          direccion: 'Centro',
          activo: true,
        },
      ],
      roles: ['VENDEDOR'],
    });

    await expect.poll(() => getTabLabels()).toEqual(['Clientes (1)']);
    expect(getBodyText()).toContain('Laura Gomez');
    expect(getBodyText()).toContain('Solo lectura');
    expect(getBodyText()).not.toContain('Nuevo cliente');
    expect(document.querySelector('button[aria-label*="Editar cliente"]')).toBeNull();
    expect(document.querySelector('button[aria-label*="Desactivar cliente"]')).toBeNull();
  });

  it('muestra la pestaña de Cuentas y Roles para administrador', async () => {
    const { getTabLabels } = mountUsuarios({ clientes: [], roles: ['ADMIN'] });

    await expect
      .poll(() => getTabLabels())
      .toEqual(['Clientes (0)', 'Empleados (1)', 'Cuentas y Roles (1)']);
  });
});

function mountUsuarios(opts: { clientes: ClienteDto[]; roles: ('ADMIN' | 'VENDEDOR' | 'ALMACEN')[] }) {
  TestBed.configureTestingModule({
    imports: [Usuarios],
    providers: [...provideAllTazyFakes()],
  });

  TestBed.inject(AuthServiceFake).configure({
    user: buildTestUser({ roles: opts.roles }),
    token: 'jwt-ok',
  });
  TestBed.inject(ClienteRepositoryFake).configure(opts.clientes);

  TestBed.createComponent(Usuarios);

  return {
    getBodyText: () => document.body.textContent ?? '',
    getTabLabels: () =>
      Array.from(document.querySelectorAll('[role="tab"]')).map((el) => el.textContent?.trim() ?? ''),
    clickNextPage: () => {
      const btn = document.querySelector('button[aria-label="Página siguiente"]') as HTMLButtonElement;
      btn.click();
    },
  };
}
