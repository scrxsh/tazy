import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { RoleName } from './auth.models';
import { AuthService } from './auth.service';

export function getDefaultRouteForRoles(roles: readonly RoleName[]): string {
  if (roles.includes('ADMIN') || roles.includes('ALMACEN')) {
    return '/tabs/dashboard';
  }
  if (roles.includes('VENDEDOR')) {
    return '/tabs/ventas';
  }
  return '/tabs/productos';
}

export const authGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  await auth.whenReady();
  if (auth.isAuthenticated()) {
    return true;
  }
  return router.createUrlTree(['/login']);
};

export const guestGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  await auth.whenReady();
  if (!auth.isAuthenticated()) {
    return true;
  }
  return router.createUrlTree([getDefaultRouteForRoles(auth.roles())]);
};

export const roleGuard = (allowedRoles: readonly RoleName[]): CanActivateFn => {
  return async () => {
    const auth = inject(AuthService);
    const router = inject(Router);
    await auth.whenReady();
    if (!auth.isAuthenticated()) {
      return router.createUrlTree(['/login']);
    }
    if (auth.hasAnyRole(allowedRoles)) {
      return true;
    }
    return router.createUrlTree([getDefaultRouteForRoles(auth.roles())]);
  };
};
