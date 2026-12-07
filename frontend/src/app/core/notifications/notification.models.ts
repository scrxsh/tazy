export type NotificationSeverity = 'Critica' | 'Advertencia' | 'Informativa';

export type NotificationSectionId = 'inbox' | 'urgent' | 'preferences';

export type NotificationSource = 'inventory' | 'sales' | 'system';

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  severity: NotificationSeverity;
  category: string;
  dateLabel: string;
  route: string;
  source: NotificationSource;
  read: boolean;
}

export interface NotificationPreferences {
  showBadge: boolean;
  animateBell: boolean;
  criticalOnly: boolean;
  browserNotifications: boolean;
}

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  showBadge: true,
  animateBell: true,
  criticalOnly: false,
  browserNotifications: false,
};

export const DEFAULT_SYSTEM_NOTIFICATIONS: readonly Omit<NotificationItem, 'read'>[] = [
  {
    id: 'sys-jasper-ready',
    title: 'Facturación PDF JasperReports disponible',
    message: 'Todas las ventas completadas generan factura electrónica lista para descarga.',
    severity: 'Informativa',
    category: 'Facturación',
    dateLabel: 'Sistema',
    route: '/reportes',
    source: 'system',
  },
  {
    id: 'sys-ml-forecast',
    title: 'Módulo de analítica DL4J preparado',
    message: 'Entrena o consulta predicciones de demanda textil desde la vista Analítica ML.',
    severity: 'Informativa',
    category: 'Analítica ML',
    dateLabel: 'Sistema',
    route: '/analytics',
    source: 'system',
  },
];
