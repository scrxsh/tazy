import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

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

export interface ProveedorPayload {
  nombreEmpresa: string;
  nit: string | null;
  encargado: string;
  telefono: string | null;
  correo: string;
  direccion: string;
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
  private readonly baseUrl = `${environment.apiUrl}/api/v1/proveedores`;

  listar(q?: string): Observable<ProveedorDto[]> {
    const params = q?.trim() ? { q: q.trim() } : undefined;
    return this.http.get<ProveedorDto[]>(this.baseUrl, { params });
  }

  crear(payload: ProveedorPayload): Observable<ProveedorDto> {
    return this.http.post<ProveedorDto>(this.baseUrl, payload);
  }

  actualizar(id: number, payload: ProveedorPayload): Observable<ProveedorDto> {
    return this.http.put<ProveedorDto>(`${this.baseUrl}/${id}`, payload);
  }

  eliminar(id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`);
  }
}

@Injectable({ providedIn: 'root' })
export class ProductoRepository {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/api/v1/productos`;

  listar(filtros?: { q?: string; tipo?: string; stockBajo?: boolean }): Observable<ProductoDto[]> {
    const params: Record<string, string> = {};
    if (filtros?.q?.trim()) params['q'] = filtros.q.trim();
    if (filtros?.tipo?.trim()) params['tipo'] = filtros.tipo.trim();
    if (filtros?.stockBajo) params['stockBajo'] = 'true';
    return this.http.get<ProductoDto[]>(this.baseUrl, { params });
  }

  crear(payload: ProductoPayload, file?: File | null): Observable<ProductoDto> {
    if (!file) {
      return this.http.post<ProductoDto>(this.baseUrl, payload);
    }
    return this.http.post<ProductoDto>(this.baseUrl, this.toFormData(payload, file));
  }

  actualizar(id: number, payload: ProductoPayload, file?: File | null): Observable<ProductoDto> {
    return this.http.put<ProductoDto>(`${this.baseUrl}/${id}`, this.toFormData(payload, file));
  }

  eliminar(id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`);
  }

  private toFormData(payload: ProductoPayload, file?: File | null): FormData {
    const formData = new FormData();
    formData.append(
      'producto',
      new Blob([JSON.stringify(payload)], { type: 'application/json' })
    );
    if (file) {
      formData.append('file', file, file.name);
    }
    return formData;
  }
}
