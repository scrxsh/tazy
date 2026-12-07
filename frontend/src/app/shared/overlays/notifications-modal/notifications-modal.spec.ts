import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NotificationsModal } from './notifications-modal';
import { NotificationsService } from '../../../core/notifications/notifications.service';
import { provideAllTazyFakes } from '../../../testing/repositories.fake';

describe(NotificationsModal, () => {
  it('filtra alertas por Críticas y permite enviar un aviso de prueba en Preferencias', async () => {
    const { notifications } = mountNotificationsModal();

    await expect.poll(() => document.body.textContent ?? '').toContain('Críticas');

    const criticalChip = Array.from(document.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Críticas'
    ) as HTMLButtonElement;
    criticalChip.click();

    await expect.poll(() => document.body.textContent ?? '').toContain('Jean Slim Azul');

    const prefsTab = Array.from(document.querySelectorAll('[role="tab"]')).find((t) =>
      t.textContent?.includes('Preferencias')
    ) as HTMLButtonElement;
    prefsTab.click();

    await expect.poll(() => document.body.textContent ?? '').toContain('Enviar aviso de prueba');

    const initialItems = notifications.items().length;
    const testBtn = Array.from(document.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Enviar aviso de prueba')
    ) as HTMLButtonElement;
    testBtn.click();

    await expect.poll(() => notifications.items().length).toBe(initialItems + 1);
  });
});

function mountNotificationsModal() {
  localStorage.clear();

  TestBed.configureTestingModule({
    imports: [NotificationsModal],
    providers: [
      provideRouter([
        { path: 'productos', children: [] },
        { path: 'ventas', children: [] },
        { path: 'soporte', children: [] },
      ]),
      ...provideAllTazyFakes(),
    ],
  });

  const notifications = TestBed.inject(NotificationsService);
  notifications.selectSection('inbox');
  notifications.refresh();

  TestBed.createComponent(NotificationsModal);

  return { notifications };
}
