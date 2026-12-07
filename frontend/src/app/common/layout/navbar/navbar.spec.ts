import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Navbar } from './navbar';
import { LayoutUiService } from '../services/layout-ui.service';
import { NotificationsService } from '../../../core/notifications/notifications.service';
import {
  AuthServiceFake,
  buildTestUser,
  provideAllTazyFakes,
} from '../../../testing/repositories.fake';

describe(Navbar, () => {
  it('muestra usuario autenticado, alterna tema, abre notificaciones/perfil y no duplica logout en el top bar', async () => {
    const { layoutUi } = mountNavbar();

    await expect.poll(() => document.body.textContent ?? '').toContain('camila');

    expect(document.querySelector('header button[aria-label="Cerrar sesión"]')).toBeNull();

    const themeBtn = document.querySelector('button[aria-label*="tema"]') as HTMLButtonElement;
    const initialLabel = themeBtn.getAttribute('aria-label');
    themeBtn.click();
    await expect.poll(() => themeBtn.getAttribute('aria-label')).not.toBe(initialLabel);

    const notifBtn = document.querySelector(
      'button[aria-label="Abrir centro de notificaciones"]'
    ) as HTMLButtonElement;
    notifBtn.click();
    await expect.poll(() => layoutUi.notificationsOpen()).toBe(true);

    const profileBtn = document.querySelector(
      'button[aria-label="Abrir perfil y configuración de usuario"]'
    ) as HTMLButtonElement;
    profileBtn.click();
    await expect.poll(() => layoutUi.profileOpen()).toBe(true);
  });
});

function mountNavbar() {
  localStorage.clear();

  TestBed.configureTestingModule({
    imports: [Navbar],
    providers: [provideRouter([{ path: 'dashboard', children: [] }]), ...provideAllTazyFakes()],
  });

  TestBed.inject(AuthServiceFake).configure({
    user: buildTestUser({ username: 'camila', roles: ['VENDEDOR'] }),
    token: 'jwt-ok',
  });

  const layoutUi = TestBed.inject(LayoutUiService);
  layoutUi.closeAllOverlays();
  TestBed.inject(NotificationsService).refresh();

  TestBed.createComponent(Navbar);

  return { layoutUi };
}
