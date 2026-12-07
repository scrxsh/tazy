import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { Login } from './login';
import { AuthServiceFake, buildTestUser, provideAuthServiceFake } from '../../../testing/repositories.fake';

describe(Login, () => {
  it('envia credenciales ingresadas al iniciar sesion', async () => {
    const { authFake, fillInput, submitForm } = await mountLogin();

    fillInput('Usuario o correo', 'admin');
    fillInput('Contraseña', 'AdminTazy2026!');
    submitForm();

    await expect
      .poll(() => authFake.loginCalls)
      .toEqual([{ username: 'admin', password: 'AdminTazy2026!' }]);
  });

  it('muestra alerta de error cuando el servidor rechaza las credenciales', async () => {
    const { authFake, fillInput, submitForm, getAlertText } = await mountLogin();
    authFake.configure({
      loginError: new HttpErrorResponse({
        status: 401,
        error: { detail: 'Credenciales inválidas' },
      }),
    });

    fillInput('Usuario o correo', 'admin');
    fillInput('Contraseña', 'incorrecta');
    submitForm();

    await expect.poll(() => getAlertText()).toContain('Credenciales inválidas');
  });

  it('redirige al vendedor a /ventas al iniciar sesion', async () => {
    const { authFake, router, fillInput, submitForm } = await mountLogin();
    authFake.configure({
      user: buildTestUser({
        id: 2,
        username: 'vendedor',
        email: 'vendedor@tazy.local',
        roles: ['VENDEDOR'],
      }),
    });

    fillInput('Usuario o correo', 'vendedor');
    fillInput('Contraseña', 'Secret123!');
    submitForm();

    await expect.poll(() => router.url).toBe('/ventas');
  });
});

async function mountLogin() {
  TestBed.configureTestingModule({
    imports: [Login],
    providers: [
      provideRouter([
        { path: 'dashboard', children: [] },
        { path: 'ventas', children: [] },
      ]),
      ...provideAuthServiceFake(),
    ],
  });

  TestBed.createComponent(Login);
  const authFake = TestBed.inject(AuthServiceFake);
  const router = TestBed.inject(Router);

  await expect.poll(() => document.querySelector('form.ng-untouched')).not.toBeNull();

  const findInputByLabel = (labelText: string): HTMLInputElement => {
    const labels = Array.from(document.querySelectorAll('label'));
    const label = labels.find((el) => el.textContent?.includes(labelText));
    const forId = label?.getAttribute('for');
    return document.getElementById(forId ?? '') as HTMLInputElement;
  };

  return {
    authFake,
    router,
    fillInput: (labelText: string, value: string) => {
      const input = findInputByLabel(labelText);
      input.value = value;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    },
    submitForm: () => {
      const form = document.querySelector('form') as HTMLFormElement;
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    },
    getAlertText: () => document.querySelector('[role="alert"]')?.textContent ?? '',
  };
}
