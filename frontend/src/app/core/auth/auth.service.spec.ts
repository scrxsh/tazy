import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from './auth.service';
import { environment } from '../../../environments/environment';

describe(AuthService, () => {
  it('persiste sesion y verifica roles tras login', () => {
    const { service, httpMock } = createAuthService();

    let authenticatedUsername: string | undefined;
    service.login({ username: 'admin', password: 'Password123' }).subscribe((res) => {
      authenticatedUsername = res.user.username;
    });

    const req = httpMock.expectOne(`${environment.apiUrl}/api/v1/auth/login`);
    expect(req.request.method).toBe('POST');
    req.flush({
      accessToken: 'acc-123',
      refreshToken: 'ref-123',
      expiresIn: 900,
      user: {
        id: 1,
        username: 'admin',
        email: 'admin@tazy.local',
        roles: ['ADMIN'],
        activo: true,
        cuentaBloqueada: false,
        empleadoId: 1,
        empleadoNombre: 'Admin',
      },
    });

    expect(authenticatedUsername).toBe('admin');
    expect(service.isAuthenticated()).toBe(true);
    expect(service.hasAnyRole(['ADMIN'])).toBe(true);
    expect(service.hasAnyRole(['VENDEDOR'])).toBe(false);
    httpMock.verify();
  });

  it('limpia tokens y revoca sesion al hacer logout', () => {
    const { service, httpMock } = createAuthService();

    service.login({ username: 'vendedor', password: 'Password123' }).subscribe();
    httpMock.expectOne(`${environment.apiUrl}/api/v1/auth/login`).flush({
      accessToken: 'acc-1',
      refreshToken: 'ref-1',
      expiresIn: 900,
      user: {
        id: 2,
        username: 'vendedor',
        email: 'v@tazy.local',
        roles: ['VENDEDOR'],
        activo: true,
        cuentaBloqueada: false,
        empleadoId: null,
        empleadoNombre: null,
      },
    });

    service.logout(false);

    const logoutReq = httpMock.expectOne(`${environment.apiUrl}/api/v1/auth/logout`);
    expect(logoutReq.request.body).toEqual({ refreshToken: 'ref-1' });
    logoutReq.flush(null);

    expect(service.isAuthenticated()).toBe(false);
    expect(service.accessToken()).toBeNull();
    httpMock.verify();
  });
});

function createAuthService() {
  localStorage.clear();
  TestBed.configureTestingModule({
    providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
  });
  return {
    service: TestBed.inject(AuthService),
    httpMock: TestBed.inject(HttpTestingController),
  };
}
