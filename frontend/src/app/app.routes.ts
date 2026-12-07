import { Routes } from '@angular/router';
import { authGuard, guestGuard, roleGuard } from './core/auth/auth.guards';
import { Layout } from './common/layout/layout';

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () => import('./pages/auth/login/login').then((m) => m.Login),
  },
  {
    path: 'register',
    canActivate: [guestGuard],
    loadComponent: () => import('./pages/auth/register/register').then((m) => m.Register),
  },
  {
    path: '',
    component: Layout,
    canActivate: [authGuard],
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      {
        path: 'dashboard',
        loadComponent: () => import('./pages/dashboard/dashboard').then((m) => m.Dashboard),
      },
      {
        path: 'productos',
        loadComponent: () => import('./pages/productos/productos').then((m) => m.Productos),
      },
      {
        path: 'proveedores',
        loadComponent: () => import('./pages/proveedores/proveedores').then((m) => m.Proveedores),
      },
      {
        path: 'ventas',
        canActivate: [roleGuard(['ADMIN', 'VENDEDOR'])],
        loadComponent: () => import('./pages/ventas/ventas').then((m) => m.Ventas),
      },
      {
        path: 'usuarios',
        loadComponent: () => import('./pages/usuarios/usuarios').then((m) => m.Usuarios),
      },
      {
        path: 'analytics',
        loadComponent: () => import('./pages/analytics/analytics').then((m) => m.Analytics),
      },
      {
        path: 'reportes',
        canActivate: [roleGuard(['ADMIN', 'VENDEDOR'])],
        loadComponent: () => import('./pages/reportes/reportes').then((m) => m.Reportes),
      },
    ],
  },
  { path: '**', redirectTo: 'dashboard' },
];
