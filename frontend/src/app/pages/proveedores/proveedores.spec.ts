import { TestBed } from '@angular/core/testing';
import { Proveedores } from './proveedores';
import { ProveedorRepositoryFake, provideAllTazyFakes } from '../../testing/repositories.fake';
import { ProveedorDto } from '../../core/repositories/catalogo.repository';

describe(Proveedores, () => {
  it('muestra los proveedores activos cargados desde el repositorio', async () => {
    TestBed.configureTestingModule({
      imports: [Proveedores],
      providers: [...provideAllTazyFakes()],
    });

    TestBed.inject(ProveedorRepositoryFake).configure([
      {
        id: 1,
        nombreEmpresa: 'Textiles Chiquinquirá SAS',
        nit: '900123456-7',
        encargado: 'Pedro Gómez',
        telefono: '3112223344',
        correo: 'ventas@textileschiq.com',
        direccion: 'Calle 15 # 8-20',
        activo: true,
      },
    ]);

    TestBed.createComponent(Proveedores);

    await expect.poll(() => document.body.textContent ?? '').toContain('Textiles Chiquinquirá SAS');
  });

  it('pagina proveedores en tarjetas M3 y permite cambiar a vista tabla', async () => {
    const sample: ProveedorDto[] = Array.from({ length: 12 }, (_, idx) => ({
      id: idx + 1,
      nombreEmpresa: `Proveedor Textil ${idx + 1}`,
      nit: `90000010${idx}-1`,
      encargado: `Encargado ${idx + 1}`,
      telefono: '3112223344',
      correo: `prov${idx + 1}@tazy.local`,
      direccion: 'Chiquinquirá',
      activo: true,
    }));

    TestBed.configureTestingModule({
      imports: [Proveedores],
      providers: [...provideAllTazyFakes()],
    });
    TestBed.inject(ProveedorRepositoryFake).configure(sample);
    TestBed.createComponent(Proveedores);

    await expect.poll(() => document.body.textContent ?? '').toContain('Proveedor Textil 1');
    expect(document.body.textContent ?? '').not.toContain('Proveedor Textil 12');

    const nextBtn = document.querySelector('button[aria-label="Página siguiente"]') as HTMLButtonElement;
    nextBtn.click();

    await expect.poll(() => document.body.textContent ?? '').toContain('Proveedor Textil 12');

    const tableBtn = Array.from(document.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Tabla')
    ) as HTMLButtonElement;
    tableBtn.click();

    await expect.poll(() => document.querySelector('table')).not.toBeNull();
  });
});
