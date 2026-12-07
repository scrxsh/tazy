import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ProductoDto } from './catalogo.repository';

export type MetodoPago = 'EFECTIVO' | 'TARJETA' | 'TRANSFERENCIA' | 'NEQUI' | 'DAVIPLATA';
export type EstadoVenta = 'COMPLETADA' | 'ANULADA';

export interface DetalleVentaDto {
  id: number;
  productoId: number;
  productoSku: string;
  productoNombre: string;
  cantidad: number;
  precioBaseUnitario: number;
  pIvaAplicado: number;
  precioUnitario: number;
  valorIva: number;
  subtotal: number;
}

export interface VentaDto {
  id: number;
  numeroFactura: string;
  fechaVenta: string;
  subtotal: number;
  totalIva: number;
  totalPagado: number;
  metodoPago: MetodoPago;
  estado: EstadoVenta;
  clienteId: number;
  clienteNombre: string;
  clienteDocumento: number;
  empleadoId: number;
  empleadoNombre: string;
  detalles: DetalleVentaDto[];
}

export interface CrearVentaPayload {
  id_cliente: number;
  id_empleado: number;
  metodo_pago: MetodoPago;
  detalles: { id_producto: number; cantidad: number }[];
}

export interface DashboardResumenDto {
  ventasTotales: number;
  ventasHoy: number;
  ingresosTotales: number;
  ingresosMes: number;
  clientesActivos: number;
  productosActivos: number;
  stockBajoCount: number;
  productosStockBajo: ProductoDto[];
  ultimasVentas: {
    id: number;
    numeroFactura: string;
    fechaVenta: string;
    clienteNombre: string;
    empleadoNombre: string;
    totalPagado: number;
    metodoPago: MetodoPago;
    estado: EstadoVenta;
  }[];
  topProductos: {
    productoId: number;
    nombre: string;
    sku: string;
    unidadesVendidas: number;
    ingresos: number;
  }[];
}

@Injectable({ providedIn: 'root' })
export class VentaRepository {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/api/v1/ventas`;

  listar(filtros?: { desde?: string; hasta?: string; estado?: EstadoVenta | '' }): Observable<VentaDto[]> {
    const params: Record<string, string> = {};
    if (filtros?.desde) params['desde'] = `${filtros.desde}T00:00:00`;
    if (filtros?.hasta) params['hasta'] = `${filtros.hasta}T23:59:59`;
    if (filtros?.estado) params['estado'] = filtros.estado;
    return this.http.get<VentaDto[]>(this.baseUrl, { params });
  }

  crear(payload: CrearVentaPayload): Observable<VentaDto> {
    return this.http.post<VentaDto>(this.baseUrl, payload);
  }

  anular(id: number): Observable<VentaDto> {
    return this.http.post<VentaDto>(`${this.baseUrl}/${id}/anular`, {});
  }

  descargarFacturaPdf(id: number): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/${id}/factura/pdf`, { responseType: 'blob' });
  }
}

@Injectable({ providedIn: 'root' })
export class DashboardRepository {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/api/v1/dashboard`;

  resumen(): Observable<DashboardResumenDto> {
    return this.http.get<DashboardResumenDto>(`${this.baseUrl}/resumen`);
  }
}

@Injectable({ providedIn: 'root' })
export class PrediccionRepository {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/api/prediccion`;

  entrenar(): Observable<string> {
    return this.http.post(`${this.baseUrl}/entrenar`, {}, { responseType: 'text' });
  }

  predecir(precio: number): Observable<number> {
    return this.http.get<number>(`${this.baseUrl}/valor_venta`, {
      params: { precio: precio.toString() },
    });
  }
}
