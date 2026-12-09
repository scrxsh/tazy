import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiConfigService } from '../config/api-config.service';

export interface ProveedorDto {
  id: number;
  nombreEmpresa: string;
  nit: string | null;
  encargado: string;
  telefono: string | null;
  correo: string;
  direccion: string;
  activo: boolean;
  createdAt?: string;
}

export interface ProductoDto {
  id: number;
  sku: string;
  nombre: string;
  color: string;
  descripcion: string | null;
  precio: number;
  pIva: number;
  precioFinal: number;
  stock: number;
  stockMinimo: number;
  stockBajo: boolean;
  tipo: string;
  talla: string;
  imgPrenda: string;
  imagenUrl: string | null;
  idProveedor: number | null;
  nombreProveedor: string | null;
  activo: boolean;
  createdAt?: string;
}

export interface ProductoPayload {
  sku?: string | null;
  nombre: string;
  color: string;
  descripcion: string | null;
  precio: number;
  pIva: number;
  stock: number;
  stockMinimo: number;
  tipo: string;
  talla: string;
  idProveedor: number | null;
}

@Injectable({ providedIn: 'root' })
export class ProveedorRepository {
  private readonly http = inject(HttpClient);
  private readonly apiConfig = inject(ApiConfigService);

  private baseUrl(): string {
    return `${this.apiConfig.apiUrl()}/api/v1/proveedores`;
  }

  listar(q?: string): Observable<ProveedorDto[]> {
    const params = q?.trim() ? { q: q.trim() } : undefined;
    return this.http.get<ProveedorDto[]>(this.baseUrl(), { params });
  }
}

@Injectable({ providedIn: 'root' })
export class ProductoRepository {
  private readonly http = inject(HttpClient);
  private readonly apiConfig = inject(ApiConfigService);

  private baseUrl(): string {
    return `${this.apiConfig.apiUrl()}/api/v1/productos`;
  }

  listar(filtros?: { q?: string; tipo?: string; stockBajo?: boolean }): Observable<ProductoDto[]> {
    const params: Record<string, string> = {};
    if (filtros?.q?.trim()) params['q'] = filtros.q.trim();
    if (filtros?.tipo?.trim()) params['tipo'] = filtros.tipo.trim();
    if (filtros?.stockBajo) params['stockBajo'] = 'true';
    return this.http.get<ProductoDto[]>(this.baseUrl(), { params });
  }

  obtenerPorId(id: number): Observable<ProductoDto> {
    return this.http.get<ProductoDto>(`${this.baseUrl()}/${id}`);
  }

  crear(payload: ProductoPayload): Observable<ProductoDto> {
    return this.http.post<ProductoDto>(this.baseUrl(), payload);
  }

  actualizar(id: number, payload: ProductoPayload): Observable<ProductoDto> {
    return this.http.put<ProductoDto>(`${this.baseUrl()}/${id}`, payload);
  }

  eliminar(id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl()}/${id}`);
  }
}
