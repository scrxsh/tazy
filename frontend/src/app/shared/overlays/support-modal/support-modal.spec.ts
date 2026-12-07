import { TestBed } from '@angular/core/testing';
import { SupportModal } from './support-modal';
import { AuthServiceFake, buildTestUser, provideAllTazyFakes } from '../../../testing/repositories.fake';

describe(SupportModal, () => {
  it('filtra preguntas frecuentes, registra incidencias locales y muestra diagnóstico del sistema', async () => {
    mountSupportModal();

    await expect
      .poll(() => document.querySelector('input[aria-label="Buscar preguntas frecuentes"]'))
      .not.toBeNull();

    const searchInput = document.querySelector(
      'input[aria-label="Buscar preguntas frecuentes"]'
    ) as HTMLInputElement;
    searchInput.value = 'JasperReports';
    searchInput.dispatchEvent(new Event('input'));

    await expect.poll(() => document.body.textContent ?? '').toContain('factura electrónica en PDF');

    const ticketTab = Array.from(document.querySelectorAll('[role="tab"]')).find((t) =>
      t.textContent?.includes('Reportar incidencia')
    ) as HTMLButtonElement;
    ticketTab.click();

    await expect.poll(() => document.querySelector('form.ng-untouched')).not.toBeNull();

    const subject = document.querySelector('#ticket-subject') as HTMLInputElement;
    subject.value = 'Fallo en filtro de reportes';
    subject.dispatchEvent(new Event('input'));

    const detail = document.querySelector('#ticket-detail') as HTMLTextAreaElement;
    detail.value = 'Al seleccionar rango semanal el listado tarda en responder en Chrome.';
    detail.dispatchEvent(new Event('input'));

    const form = document.querySelector('form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));

    await expect.poll(() => document.body.textContent ?? '').toContain('TAZ-');
    expect(document.body.textContent ?? '').toContain('Fallo en filtro de reportes');

    const diagnosticTab = Array.from(document.querySelectorAll('[role="tab"]')).find((t) =>
      t.textContent?.includes('Diagnóstico')
    ) as HTMLButtonElement;
    diagnosticTab.click();

    await expect.poll(() => document.body.textContent ?? '').toContain('http://localhost:8080');
  });
});

function mountSupportModal() {
  localStorage.clear();

  TestBed.configureTestingModule({
    imports: [SupportModal],
    providers: [...provideAllTazyFakes()],
  });

  TestBed.inject(AuthServiceFake).configure({
    user: buildTestUser({ username: 'admin', roles: ['ADMIN'] }),
    token: 'jwt-ok',
  });

  TestBed.createComponent(SupportModal);
}
