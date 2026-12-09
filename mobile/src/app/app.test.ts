import { provideIcons } from '@ng-icons/core';
import { provideNativeHttpClient } from '@ng-native/platform/http';
import { provideNativeRouter } from '@ng-native/router';
import { render, screen, userEvent } from '@ng-native/testing';
import { describe, expect, test } from 'vitest';
import { routes } from './app.routes.ts';
import { ApiConfigService } from './core/config/api-config.service.ts';
import { TAZY_ICONS } from './core/icons/app-icons.ts';
import { formatCop } from './core/utils/format.utils.ts';
import { LoginPage } from './pages/auth/login/login.ts';

describe('Tazy Mobile MVP', () => {
  test('renderiza LoginPage y muestra validación al enviar vacío', async () => {
    await render(LoginPage, {
      providers: [provideNativeRouter(routes), provideNativeHttpClient(), provideIcons(TAZY_ICONS)],
    });

    expect(screen.getByText('Tazy-SM')).toBeTruthy();
    expect(screen.getByText('Iniciar sesión')).toBeTruthy();

    await userEvent.setup().press(screen.getByRole('button', { name: 'Entrar al sistema' }));

    expect(screen.getByText('Ingresa tu usuario o correo electrónico.')).toBeTruthy();
    expect(screen.getByText('La contraseña es obligatoria.')).toBeTruthy();
  });

  test('ApiConfigService reescribe localhost y rutas relativas de imágenes', async () => {
    const cfg = new ApiConfigService();
    await cfg.setApiUrl('http://192.168.1.42:8080/');

    expect(cfg.apiUrl()).toBe('http://192.168.1.42:8080');
    expect(cfg.resolveImageUrl('http://localhost:8080/uploads/images/camisa.png')).toBe(
      'http://192.168.1.42:8080/uploads/images/camisa.png'
    );
    expect(cfg.resolveImageUrl('/uploads/images/pantalon.jpg')).toBe(
      'http://192.168.1.42:8080/uploads/images/pantalon.jpg'
    );
    expect(cfg.resolveImageUrl(null)).toBeNull();
  });

  test('formatCop formatea montos en pesos colombianos', () => {
    const formatted = formatCop(65000);
    expect(formatted).toContain('65');
    expect(formatted).toContain('000');
  });
});
