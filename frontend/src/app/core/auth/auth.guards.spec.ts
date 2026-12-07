import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';
import { authGuard, roleGuard } from './auth.guards';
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

  it('redirige a /dashboard cuando el rol no esta autorizado', () => {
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
