import { inject } from '@angular/core';
import { Routes } from '@angular/router';
import { authGuard, getDefaultRouteForRoles, guestGuard } from './core/auth/auth.guards';
import { AuthService } from './core/auth/auth.service';
import { TabsShell } from './layout/tabs-shell';

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () => import('./pages/auth/login/login').then((m) => m.LoginPage),
  },
  {
    path: 'register',
    canActivate: [guestGuard],
    loadComponent: () => import('./pages/auth/register/register').then((m) => m.RegisterPage),
  },
  {
    path: 'tabs',
    component: TabsShell,
    canActivate: [authGuard],
    children: [
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./pages/dashboard/dashboard').then((m) => m.DashboardPage),
      },
      {
        path: 'productos',
        loadComponent: () =>
          import('./pages/productos/productos').then((m) => m.ProductosPage),
      },
      {
        path: 'ventas',
        loadComponent: () => import('./pages/ventas/ventas').then((m) => m.VentasPage),
      },
      {
        path: 'cuenta',
        loadComponent: () => import('./pages/cuenta/cuenta').then((m) => m.CuentaPage),
      },
      {
        path: '',
        pathMatch: 'full',
        redirectTo: () => getDefaultRouteForRoles(inject(AuthService).roles()),
      },
    ],
  },
  {
    path: 'producto/:id',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./pages/productos/producto-detail').then((m) => m.ProductoDetailPage),
  },
  {
    path: '',
    pathMatch: 'full',
    redirectTo: () => {
      const auth = inject(AuthService);
      return auth.isAuthenticated() ? getDefaultRouteForRoles(auth.roles()) : '/login';
    },
  },
  {
    path: '**',
    redirectTo: '/tabs/productos',
  },
];
