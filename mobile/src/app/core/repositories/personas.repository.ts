import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiConfigService } from '../config/api-config.service';

export interface ClienteDto {
  id: number;
  nombre: string;
  n_documento: number;
  email: string;
  telefono: string;
  direccion: string;
  activo: boolean;
  createdAt?: string;
}

export interface EmpleadoDto {
  id: number;
  nombre: string;
  n_documento: number;
  email: string;
  telefono: string;
  direccion: string;
  cargo: string;
  activo: boolean;
  createdAt?: string;
}

@Injectable({ providedIn: 'root' })
export class ClienteRepository {
  private readonly http = inject(HttpClient);
  private readonly apiConfig = inject(ApiConfigService);

  private baseUrl(): string {
    return `${this.apiConfig.apiUrl()}/api/v1/clientes`;
  }

  listar(q?: string): Observable<ClienteDto[]> {
    const params = q?.trim() ? { q: q.trim() } : undefined;
    return this.http.get<ClienteDto[]>(this.baseUrl(), { params });
  }
}

@Injectable({ providedIn: 'root' })
export class EmpleadoRepository {
  private readonly http = inject(HttpClient);
  private readonly apiConfig = inject(ApiConfigService);

  private baseUrl(): string {
    return `${this.apiConfig.apiUrl()}/api/v1/empleados`;
  }

  listar(q?: string): Observable<EmpleadoDto[]> {
    const params = q?.trim() ? { q: q.trim() } : undefined;
    return this.http.get<EmpleadoDto[]>(this.baseUrl(), { params });
  }
}
