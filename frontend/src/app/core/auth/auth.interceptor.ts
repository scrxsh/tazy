import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, switchMap, throwError } from 'rxjs';
import { AuthService } from './auth.service';

const AUTH_PUBLIC_PATHS = ['/api/v1/auth/login', '/api/v1/auth/register', '/api/v1/auth/refresh', '/api/v1/auth/logout'];

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);
  const router = inject(Router);
  const isAuthPublic = AUTH_PUBLIC_PATHS.some((path) => req.url.includes(path));

  const token = authService.accessToken();
  const authReq =
    token && !isAuthPublic
      ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
      : req;

  return next(authReq).pipe(
    catchError((error: unknown) => {
      if (
        error instanceof HttpErrorResponse &&
        error.status === 401 &&
        !isAuthPublic &&
        !req.headers.has('X-Auth-Retried')
      ) {
        return authService.refreshSession().pipe(
          switchMap((res) => {
            const retried = req.clone({
              setHeaders: {
                Authorization: `Bearer ${res.accessToken}`,
                'X-Auth-Retried': 'true',
              },
            });
            return next(retried);
          }),
          catchError((refreshErr) => {
            authService.clearSession();
            if (!router.url.startsWith('/tienda')) {
              void router.navigate(['/login']);
            }
            return throwError(() => refreshErr);
          })
        );
      }
      return throwError(() => error);
    })
  );
};
