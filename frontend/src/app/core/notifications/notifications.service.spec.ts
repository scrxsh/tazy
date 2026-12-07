import { TestBed } from '@angular/core/testing';
import { NotificationsService } from './notifications.service';
import {
  DashboardRepositoryFake,
  provideAllTazyFakes,
} from '../../testing/repositories.fake';

describe(NotificationsService, () => {
  it('sintetiza alertas de stock crítico desde el dashboard y gestiona lecturas, descartes y avisos de prueba', async () => {
    const { service, dashboardFake } = setupNotifications();

    dashboardFake.configure({
      ventasTotales: 5,
      ventasHoy: 1,
      ingresosTotales: 200000,
      ingresosMes: 200000,
      clientesActivos: 4,
      productosActivos: 10,
      stockBajoCount: 1,
      productosStockBajo: [
        {
          id: 99,
          sku: 'CHA-09',
          nombre: 'Chaqueta Denim',
          color: 'Índigo',
          descripcion: null,
          precio: 150000,
          pIva: 0.19,
          precioFinal: 178500,
          stock: 0,
          stockMinimo: 4,
          stockBajo: true,
          tipo: 'Chaqueta',
          talla: 'M',
          imgPrenda: 'chaqueta.png',
          imagenUrl: null,
          idProveedor: null,
          nombreProveedor: null,
          activo: true,
        },
      ],
      ultimasVentas: [],
      topProductos: [],
    });

    service.refresh();

    await expect
      .poll(() => service.items().some((item) => item.id === 'stock-99' && item.severity === 'Critica'))
      .toBe(true);

    const beforeCount = service.unreadCount();
    service.sendTestNotification();
    expect(service.unreadCount()).toBe(beforeCount + 1);

    service.markAllAsRead();
    expect(service.unreadCount()).toBe(0);

    service.dismiss('stock-99');
    expect(service.items().some((item) => item.id === 'stock-99')).toBe(false);

    service.restoreDefaults();
    expect(service.items().some((item) => item.id === 'stock-99')).toBe(true);
  });
});

function setupNotifications() {
  localStorage.clear();

  TestBed.configureTestingModule({
    providers: [...provideAllTazyFakes()],
  });

  const dashboardFake = TestBed.inject(DashboardRepositoryFake);
  const service = TestBed.inject(NotificationsService);

  return { service, dashboardFake };
}
