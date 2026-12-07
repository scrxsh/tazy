import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { BottomNav } from './bottom-nav';
import { LayoutUiService } from '../services/layout-ui.service';
import {
  AuthServiceFake,
  buildTestUser,
  provideAuthServiceFake,
} from '../../../testing/repositories.fake';

describe(BottomNav, () => {
  it('muestra destinos primarios móviles según rol y abre el sheet Más con soporte y ajustes', async () => {
    const { layoutUi } = mountBottomNav('ADMIN');

    await expect
      .poll(() =>
        Array.from(document.querySelectorAll('nav[aria-label="Navegación móvil"] a > span:last-child')).map(
          (el) => el.textContent?.trim() ?? ''
        )
      )
      .toEqual(['Inicio', 'Ventas', 'Prendas', 'Personas']);

    const moreBtn = document.querySelector(
      'button[aria-label="Más opciones y módulos"]'
    ) as HTMLButtonElement;
    moreBtn.click();

    await expect.poll(() => document.querySelector('#mobile-more-sheet')).not.toBeNull();
    const sheetText = document.querySelector('#mobile-more-sheet')?.textContent ?? '';
    expect(sheetText).toContain('Proveedores');
    expect(sheetText).toContain('Analítica ML');
    expect(sheetText).toContain('Reportes');
    expect(sheetText).toContain('Soporte');

    const supportBtn = Array.from(
      document.querySelectorAll('#mobile-more-sheet button')
    ).find((b) => b.textContent?.includes('Soporte')) as HTMLButtonElement;
    supportBtn.click();
    await expect.poll(() => layoutUi.supportOpen()).toBe(true);

    moreBtn.click();
    await expect.poll(() => document.querySelector('#mobile-more-sheet')).not.toBeNull();
    const settingsBtn = Array.from(
      document.querySelectorAll('#mobile-more-sheet button')
    ).find((b) => b.textContent?.includes('Ajustes')) as HTMLButtonElement;
    settingsBtn.click();
    await expect.poll(() => layoutUi.settingsOpen()).toBe(true);
  });

  it('adapta los 4 accesos primarios móviles para rol ALMACEN', async () => {
    mountBottomNav('ALMACEN');

    await expect
      .poll(() =>
        Array.from(document.querySelectorAll('nav[aria-label="Navegación móvil"] a > span:last-child')).map(
          (el) => el.textContent?.trim() ?? ''
        )
      )
      .toEqual(['Inicio', 'Prendas', 'Provee.', 'Personas']);
  });

  it('adapta accesos móviles para rol VENDEDOR sin Dashboard ni Proveedores', async () => {
    mountBottomNav('VENDEDOR');

    await expect
      .poll(() =>
        Array.from(document.querySelectorAll('nav[aria-label="Navegación móvil"] a > span:last-child')).map(
          (el) => el.textContent?.trim() ?? ''
        )
      )
      .toEqual(['Ventas', 'Prendas', 'Personas', 'Reportes']);
  });
});

function mountBottomNav(role: 'ADMIN' | 'VENDEDOR' | 'ALMACEN') {
  localStorage.clear();

  TestBed.configureTestingModule({
    imports: [BottomNav],
    providers: [
      provideRouter([
        { path: 'dashboard', children: [] },
        { path: 'ventas', children: [] },
        { path: 'productos', children: [] },
        { path: 'proveedores', children: [] },
        { path: 'usuarios', children: [] },
        { path: 'analytics', children: [] },
        { path: 'reportes', children: [] },
        { path: 'login', children: [] },
      ]),
      ...provideAuthServiceFake(),
    ],
  });

  TestBed.inject(AuthServiceFake).configure({
    user: buildTestUser({ roles: [role] }),
    token: 'jwt-ok',
  });

  const layoutUi = TestBed.inject(LayoutUiService);
  layoutUi.closeAllOverlays();

  TestBed.createComponent(BottomNav);

  return { layoutUi };
}
