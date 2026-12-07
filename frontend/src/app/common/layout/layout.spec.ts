import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Layout } from './layout';
import { LayoutUiService } from './services/layout-ui.service';
import { provideAllTazyFakes } from '../../testing/repositories.fake';

describe(Layout, () => {
  it('renderiza sidebar, navbar, contenido principal, bottom-nav móvil y modales bajo demanda', async () => {
    localStorage.clear();

    TestBed.configureTestingModule({
      imports: [Layout],
      providers: [
        provideRouter([
          { path: 'dashboard', children: [] },
          { path: 'login', children: [] },
        ]),
        ...provideAllTazyFakes(),
      ],
    });
    await TestBed.compileComponents();

    const layoutUi = TestBed.inject(LayoutUiService);
    layoutUi.closeAllOverlays();

    TestBed.createComponent(Layout);

    await expect.poll(() => document.querySelector('aside')).not.toBeNull();
    expect(document.querySelector('header')).not.toBeNull();
    expect(document.querySelector('main')).not.toBeNull();
    expect(document.querySelector('nav[aria-label="Navegación móvil"]')).not.toBeNull();

    layoutUi.openSettings();
    await expect.poll(() => document.querySelector('[aria-labelledby="settings-modal-title"]')).not.toBeNull();

    layoutUi.openNotifications();
    await expect
      .poll(() => document.querySelector('[aria-labelledby="notifications-modal-title"]'))
      .not.toBeNull();

    layoutUi.openProfile();
    await expect.poll(() => document.querySelector('[aria-labelledby="profile-modal-title"]')).not.toBeNull();

    layoutUi.openSupport();
    await expect.poll(() => document.querySelector('[aria-labelledby="support-modal-title"]')).not.toBeNull();

    layoutUi.closeAllOverlays();
    await expect.poll(() => document.querySelector('[role="dialog"]')).toBeNull();

    const chatbotBtn = document.querySelector(
      'button[aria-label="Abrir asistente virtual Tazy IA"]'
    ) as HTMLButtonElement;
    expect(chatbotBtn).not.toBeNull();
    chatbotBtn.click();

    await expect.poll(() => document.querySelector('#tazy-chatbot-panel')?.textContent ?? '').toContain('Próximamente');

    const closeChatbotBtn = document.querySelector(
      'button[aria-label="Cerrar asistente virtual"]'
    ) as HTMLButtonElement;
    closeChatbotBtn.click();
    await expect.poll(() => document.querySelector('#tazy-chatbot-panel')).toBeNull();
  });
});
