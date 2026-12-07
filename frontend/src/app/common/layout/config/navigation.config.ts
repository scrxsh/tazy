import { RoleName } from '../../../core/auth/auth.models';

export interface NavDestination {
  label: string;
  shortLabel: string;
  route: string;
  icon: string;
  roles: readonly RoleName[];
  subtitle: string;
}

export const SIDEBAR_NAV_ITEMS: readonly NavDestination[] = [
  {
    label: 'Dashboard',
    shortLabel: 'Inicio',
    route: '/dashboard',
    icon: 'pie_chart',
    roles: ['ADMIN', 'ALMACEN'],
    subtitle: 'Resumen ejecutivo BI de ventas, ingresos e inventario textil',
  },
  {
    label: 'Ventas y POS',
    shortLabel: 'Ventas',
    route: '/ventas',
    icon: 'point_of_sale',
    roles: ['ADMIN', 'VENDEDOR'],
    subtitle: 'Punto de venta rápido y emisión de facturas electrónicas',
  },
  {
    label: 'Productos',
    shortLabel: 'Prendas',
    route: '/productos',
    icon: 'inventory_2',
    roles: [],
    subtitle: 'Catálogo de prendas, tallas, precios y control de stock',
  },
  {
    label: 'Proveedores',
    shortLabel: 'Provee.',
    route: '/proveedores',
    icon: 'local_shipping',
    roles: ['ADMIN', 'ALMACEN'],
    subtitle: 'Directorio textil, suministros y contactos comerciales',
  },
  {
    label: 'Personas',
    shortLabel: 'Personas',
    route: '/usuarios',
    icon: 'groups',
    roles: [],
    subtitle: 'Clientes, empleados y administración de cuentas JWT',
  },
  {
    label: 'Analítica ML',
    shortLabel: 'Analítica',
    route: '/analytics',
    icon: 'insights',
    roles: [],
    subtitle: 'Predicción de demanda y precios sugeridos con red neuronal',
  },
  {
    label: 'Reportes',
    shortLabel: 'Reportes',
    route: '/reportes',
    icon: 'receipt_long',
    roles: ['ADMIN', 'VENDEDOR'],
    subtitle: 'Historial de facturas, descargas PDF y conciliación',
  },
];

export const ROUTE_META_MAP: Readonly<Record<string, { title: string; subtitle: string }>> = {
  '/dashboard': {
    title: 'Resumen Comercial',
    subtitle: 'Métricas de inventario, ventas POS y alertas',
  },
  '/ventas': {
    title: 'Ventas y POS',
    subtitle: 'Facturación rápida y cálculo automático de IVA',
  },
  '/productos': {
    title: 'Catálogo de Prendas',
    subtitle: 'Inventario textil, imágenes y umbrales de stock mínimo',
  },
  '/proveedores': {
    title: 'Proveedores',
    subtitle: 'Aliados comerciales y abastecimiento',
  },
  '/usuarios': {
    title: 'Clientes, Equipo y Cuentas',
    subtitle: 'Directorio operativo y control de roles',
  },
  '/analytics': {
    title: 'Analítica Predictiva ML',
    subtitle: 'Estimación de demanda textil con DL4J',
  },
  '/reportes': {
    title: 'Reportes y Facturación PDF',
    subtitle: 'Historial y exportación JasperReports',
  },
};

export function filterNavByRoles(
  items: readonly NavDestination[],
  roles: readonly RoleName[]
): NavDestination[] {
  return items.filter(
    (item) => item.roles.length === 0 || item.roles.some((role) => roles.includes(role))
  );
}

export function getDefaultRouteForRoles(roles: readonly RoleName[]): string {
  if (roles.includes('ADMIN') || roles.includes('ALMACEN')) {
    return '/dashboard';
  }
  if (roles.includes('VENDEDOR')) {
    return '/ventas';
  }
  return '/tienda';
}

export function getMobileNavigation(roles: readonly RoleName[]): {
  primary: NavDestination[];
  secondary: NavDestination[];
} {
  const visible = filterNavByRoles(SIDEBAR_NAV_ITEMS, roles);
  const preferredOrder = ['/dashboard', '/ventas', '/productos', '/usuarios', '/reportes'];
  const hasVentas = visible.some((item) => item.route === '/ventas');

  if (hasVentas) {
    const primary = preferredOrder
      .map((route) => visible.find((item) => item.route === route))
      .filter((item): item is NavDestination => Boolean(item))
      .slice(0, 4);
    const primaryRoutes = new Set(primary.map((item) => item.route));
    const secondary = visible.filter((item) => !primaryRoutes.has(item.route));
    return { primary, secondary };
  }

  return {
    primary: visible.slice(0, 4),
    secondary: visible.slice(4),
  };
}
