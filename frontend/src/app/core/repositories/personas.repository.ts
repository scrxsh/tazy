import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { RoleName, UserSummary } from '../auth/auth.models';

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

export interface ClientePayload {
  nombre: string;
  n_documento: number;
  email: string;
  telefono: string;
  direccion: string;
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

export interface EmpleadoPayload {
  nombre: string;
  n_documento: number;
  email: string;
  telefono: string;
  direccion: string;
  cargo: string;
}

export interface CreateUsuarioPayload {
  username: string;
  email: string;
  password: string;
  roles: RoleName[];
  empleadoId?: number | null;
}

@Injectable({ providedIn: 'root' })
export class ClienteRepository {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/api/v1/clientes`;

  listar(q?: string): Observable<ClienteDto[]> {
    const params = q?.trim() ? { q: q.trim() } : undefined;
    return this.http.get<ClienteDto[]>(this.baseUrl, { params });
  }

  crear(payload: ClientePayload): Observable<ClienteDto> {
    return this.http.post<ClienteDto>(this.baseUrl, payload);
  }

  actualizar(id: number, payload: ClientePayload): Observable<ClienteDto> {
    return this.http.put<ClienteDto>(`${this.baseUrl}/${id}`, payload);
  }

  eliminar(id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`);
  }
}

@Injectable({ providedIn: 'root' })
export class EmpleadoRepository {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/api/v1/empleados`;

  listar(q?: string): Observable<EmpleadoDto[]> {
    const params = q?.trim() ? { q: q.trim() } : undefined;
    return this.http.get<EmpleadoDto[]>(this.baseUrl, { params });
  }

  crear(payload: EmpleadoPayload): Observable<EmpleadoDto> {
    return this.http.post<EmpleadoDto>(this.baseUrl, payload);
  }

  actualizar(id: number, payload: EmpleadoPayload): Observable<EmpleadoDto> {
    return this.http.put<EmpleadoDto>(`${this.baseUrl}/${id}`, payload);
  }

  eliminar(id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`);
  }
}

@Injectable({ providedIn: 'root' })
export class UsuarioRepository {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/api/v1/usuarios`;

  listar(): Observable<UserSummary[]> {
    return this.http.get<UserSummary[]>(this.baseUrl);
  }

  crear(payload: CreateUsuarioPayload): Observable<UserSummary> {
    return this.http.post<UserSummary>(this.baseUrl, payload);
  }

  actualizarRoles(id: number, roles: RoleName[]): Observable<UserSummary> {
    return this.http.put<UserSummary>(`${this.baseUrl}/${id}/roles`, { roles });
  }

  actualizarEstado(id: number, activo: boolean, cuentaBloqueada: boolean): Observable<UserSummary> {
    return this.http.patch<UserSummary>(`${this.baseUrl}/${id}/estado`, { activo, cuentaBloqueada });
  }
}
