import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Sidebar } from './sidebar';
import { LayoutUiService } from '../services/layout-ui.service';
import {
  AuthServiceFake,
  buildTestUser,
  provideAuthServiceFake,
} from '../../../testing/repositories.fake';

describe(Sidebar, () => {
  it('oculta Ventas y Reportes para usuarios con rol ALMACEN', async () => {
    const { getNavLabels } = mountSidebar('ALMACEN');

    await expect
      .poll(() => getNavLabels())
      .toEqual(['Dashboard', 'Productos', 'Proveedores', 'Personas', 'Analítica ML']);
  });

  it('oculta Dashboard y Proveedores para usuarios con rol VENDEDOR', async () => {
    const { getNavLabels } = mountSidebar('VENDEDOR');

    await expect
      .poll(() => getNavLabels())
      .toEqual(['Ventas y POS', 'Productos', 'Personas', 'Analítica ML', 'Reportes']);
  });

  it('muestra rutas operativas para ADMIN e incluye modales de Soporte, Configuración y Cerrar sesión', async () => {
    const { getNavLabels, authFake, layoutUi } = mountSidebar('ADMIN');

    await expect
      .poll(() => getNavLabels())
      .toEqual([
        'Dashboard',
        'Ventas y POS',
        'Productos',
        'Proveedores',
        'Personas',
        'Analítica ML',
        'Reportes',
      ]);

    const supportBtn = document.querySelector(
      'button[aria-label="Abrir centro de soporte"]'
    ) as HTMLButtonElement;
    supportBtn.click();
    await expect.poll(() => layoutUi.supportOpen()).toBe(true);

    const settingsBtn = document.querySelector(
      'button[aria-label="Abrir configuración de apariencia"]'
    ) as HTMLButtonElement;
    settingsBtn.click();
    await expect.poll(() => layoutUi.settingsOpen()).toBe(true);

    const logoutBtn = document.querySelector(
      'aside button[aria-label="Cerrar sesión"]'
    ) as HTMLButtonElement;
    logoutBtn.click();
    expect(authFake.logoutCalls).toBe(1);
  });
});

function mountSidebar(role: 'ADMIN' | 'VENDEDOR' | 'ALMACEN') {
  localStorage.clear();

  TestBed.configureTestingModule({
    imports: [Sidebar],
    providers: [
      provideRouter([
        { path: 'dashboard', children: [] },
        { path: 'login', children: [] },
      ]),
      ...provideAuthServiceFake(),
    ],
  });

  const authFake = TestBed.inject(AuthServiceFake);
  authFake.configure({
    user: buildTestUser({ roles: [role] }),
    token: 'jwt-ok',
  });
  const layoutUi = TestBed.inject(LayoutUiService);
  layoutUi.setSidebarCollapsed(false);
  layoutUi.closeAllOverlays();

  TestBed.createComponent(Sidebar);

  return {
    authFake,
    layoutUi,
    getNavLabels: () =>
      Array.from(document.querySelectorAll('aside nav a span:last-child')).map(
        (el) => el.textContent?.trim() ?? ''
      ),
  };
}
