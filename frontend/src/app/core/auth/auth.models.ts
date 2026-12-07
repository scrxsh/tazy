export type RoleName = 'ADMIN' | 'VENDEDOR' | 'ALMACEN' | 'CLIENTE' | 'INVITADO';

export interface UserSummary {
  id: number;
  username: string;
  email: string;
  roles: RoleName[];
  activo: boolean;
  cuentaBloqueada: boolean;
  empleadoId: number | null;
  empleadoNombre: string | null;
  createdAt?: string;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  user: UserSummary;
}

export interface LoginPayload {
  username: string;
  password: string;
}

export interface RegisterPayload {
  username: string;
  email: string;
  password: string;
  rol?: 'CLIENTE' | 'VENDEDOR';
}
