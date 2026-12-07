import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';
import { authGuard, guestGuard, roleGuard } from './auth.guards';
import {
  AuthServiceFake,
  buildTestUser,
  provideAuthServiceFake,
} from '../../testing/repositories.fake';

describe('authGuards', () => {
  it('redirige a /login cuando no hay sesion activa', () => {
    const { authFake, router } = setupGuards();
    authFake.configure({ user: null, token: null });

    const result = TestBed.runInInjectionContext(() =>
      authGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot)
    );

    expect(result).toBeInstanceOf(UrlTree);
    expect(router.serializeUrl(result as UrlTree)).toBe('/login');
  });

  it('permite acceso cuando el usuario esta autenticado y tiene rol requerido', () => {
    const { authFake } = setupGuards();
    authFake.configure({
      user: buildTestUser({ roles: ['VENDEDOR'] }),
      token: 'valid-token',
    });

    const guard = roleGuard(['ADMIN', 'VENDEDOR']);
    const result = TestBed.runInInjectionContext(() =>
      guard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot)
    );

    expect(result).toBe(true);
  });

  it('redirige a /dashboard cuando ALMACEN intenta entrar a ruta no autorizada', () => {
    const { authFake, router } = setupGuards();
    authFake.configure({
      user: buildTestUser({ roles: ['ALMACEN'] }),
      token: 'valid-token',
    });

    const guard = roleGuard(['ADMIN', 'VENDEDOR']);
    const result = TestBed.runInInjectionContext(() =>
      guard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot)
    );

    expect(result).toBeInstanceOf(UrlTree);
    expect(router.serializeUrl(result as UrlTree)).toBe('/dashboard');
  });

  it('redirige a /ventas cuando VENDEDOR intenta entrar a Dashboard o Proveedores y en guestGuard', () => {
    const { authFake, router } = setupGuards();
    authFake.configure({
      user: buildTestUser({ roles: ['VENDEDOR'] }),
      token: 'valid-token',
    });

    const guard = roleGuard(['ADMIN', 'ALMACEN']);
    const roleResult = TestBed.runInInjectionContext(() =>
      guard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot)
    );
    expect(roleResult).toBeInstanceOf(UrlTree);
    expect(router.serializeUrl(roleResult as UrlTree)).toBe('/ventas');

    const guestResult = TestBed.runInInjectionContext(() =>
      guestGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot)
    );
    expect(guestResult).toBeInstanceOf(UrlTree);
    expect(router.serializeUrl(guestResult as UrlTree)).toBe('/ventas');
  });

  it('redirige a /tienda cuando CLIENTE intenta entrar al panel administrativo y en guestGuard', () => {
    const { authFake, router } = setupGuards();
    authFake.configure({
      user: buildTestUser({ roles: ['CLIENTE'] }),
      token: 'valid-token',
    });

    const panelGuard = roleGuard(['ADMIN', 'VENDEDOR', 'ALMACEN']);
    const roleResult = TestBed.runInInjectionContext(() =>
      panelGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot)
    );
    expect(roleResult).toBeInstanceOf(UrlTree);
    expect(router.serializeUrl(roleResult as UrlTree)).toBe('/tienda');

    const guestResult = TestBed.runInInjectionContext(() =>
      guestGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot)
    );
    expect(guestResult).toBeInstanceOf(UrlTree);
    expect(router.serializeUrl(guestResult as UrlTree)).toBe('/tienda');
  });
});

function setupGuards() {
  TestBed.configureTestingModule({
    providers: [provideRouter([]), ...provideAuthServiceFake()],
  });
  return {
    authFake: TestBed.inject(AuthServiceFake),
    router: TestBed.inject(Router),
  };
}
