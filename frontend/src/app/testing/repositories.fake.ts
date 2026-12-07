import { Injectable, Provider, computed, signal } from '@angular/core';
import { Observable, of, throwError } from 'rxjs';
import {
  AuthResponse,
  LoginPayload,
  RegisterPayload,
  RoleName,
  UserSummary,
} from '../core/auth/auth.models';
import { AuthService } from '../core/auth/auth.service';
import {
  ClienteDto,
  ClientePayload,
  ClienteRepository,
  CreateUsuarioPayload,
  EmpleadoDto,
  EmpleadoPayload,
  EmpleadoRepository,
  UsuarioRepository,
} from '../core/repositories/personas.repository';
import {
  ProductoDto,
  ProductoPayload,
  ProductoRepository,
  ProveedorDto,
  ProveedorPayload,
  ProveedorRepository,
} from '../core/repositories/catalogo.repository';
import {
  CrearVentaPayload,
  DashboardRepository,
  DashboardResumenDto,
  PrediccionRepository,
  VentaDto,
  VentaRepository,
} from '../core/repositories/ventas.repository';

export function buildTestUser(overrides: Partial<UserSummary> = {}): UserSummary {
  return {
    id: 1,
    username: 'admin',
    email: 'admin@tazy.local',
    roles: ['ADMIN'],
    activo: true,
    cuentaBloqueada: false,
    empleadoId: 1,
    empleadoNombre: 'Administrador General',
    ...overrides,
  };
}

@Injectable()
export class AuthServiceFake {
  private readonly _user = signal<UserSummary | null>(buildTestUser());
  private readonly _token = signal<string | null>('fake-jwt-token');

  readonly user = this._user.asReadonly();
  readonly accessToken = this._token.asReadonly();
  readonly isAuthenticated = computed(() => Boolean(this._token() && this._user()));
  readonly roles = computed<RoleName[]>(() => this._user()?.roles ?? []);

  loginCalls: LoginPayload[] = [];
  logoutCalls = 0;
  private nextLoginError: unknown = null;

  configure(opts: { user?: UserSummary | null; token?: string | null; loginError?: unknown }): void {
    if ('user' in opts) this._user.set(opts.user ?? null);
    if ('token' in opts) this._token.set(opts.token ?? null);
    if ('loginError' in opts) this.nextLoginError = opts.loginError ?? null;
  }

  hasAnyRole(allowed: readonly RoleName[]): boolean {
    if (allowed.length === 0) return true;
    return allowed.some((r) => this.roles().includes(r));
  }

  login(payload: LoginPayload): Observable<AuthResponse> {
    this.loginCalls.push(payload);
    if (this.nextLoginError) {
      return throwError(() => this.nextLoginError);
    }
    const user = this._user() ?? buildTestUser({ username: payload.username });
    this._user.set(user);
    this._token.set('fake-access-token');
    return of({
      accessToken: 'fake-access-token',
      refreshToken: 'fake-refresh-token',
      expiresIn: 900,
      user,
    });
  }

  register(payload: RegisterPayload): Observable<AuthResponse> {
    const user = buildTestUser({
      id: 20,
      username: payload.username,
      email: payload.email,
      roles: ['VENDEDOR'],
    });
    this._user.set(user);
    this._token.set('fake-access-token');
    return of({
      accessToken: 'fake-access-token',
      refreshToken: 'fake-refresh-token',
      expiresIn: 900,
      user,
    });
  }

  refreshSession(): Observable<AuthResponse> {
    return this.login({ username: 'admin', password: '' });
  }

  fetchCurrentUser(): Observable<UserSummary> {
    return of(this._user() ?? buildTestUser());
  }

  logout(): void {
    this.logoutCalls++;
    this.clearSession();
  }

  clearSession(): void {
    this._token.set(null);
    this._user.set(null);
  }
}

@Injectable()
export class ClienteRepositoryFake {
  private items: ClienteDto[] = [];

  configure(clientes: ClienteDto[]): void {
    this.items = [...clientes];
  }

  listar(q?: string): Observable<ClienteDto[]> {
    const term = q?.trim().toLowerCase() ?? '';
    if (!term) return of([...this.items]);
    return of(
      this.items.filter(
        (c) =>
          c.nombre.toLowerCase().includes(term) ||
          c.email.toLowerCase().includes(term) ||
          String(c.n_documento).includes(term)
      )
    );
  }

  crear(payload: ClientePayload): Observable<ClienteDto> {
    const nuevo: ClienteDto = { id: this.items.length + 1, ...payload, activo: true };
    this.items.push(nuevo);
    return of(nuevo);
  }

  actualizar(id: number, payload: ClientePayload): Observable<ClienteDto> {
    const updated: ClienteDto = { id, ...payload, activo: true };
    this.items = this.items.map((c) => (c.id === id ? updated : c));
    return of(updated);
  }

  eliminar(id: number): Observable<void> {
    this.items = this.items.filter((c) => c.id !== id);
    return of(undefined);
  }
}

@Injectable()
export class EmpleadoRepositoryFake {
  private items: EmpleadoDto[] = [
    {
      id: 1,
      nombre: 'Luis Vendedor',
      n_documento: 1053000111,
      email: 'luis@tazy.local',
      telefono: '3101112233',
      direccion: 'Cra 10 # 12-30',
      cargo: 'Vendedor',
      activo: true,
    },
  ];

  configure(empleados: EmpleadoDto[]): void {
    this.items = [...empleados];
  }

  listar(): Observable<EmpleadoDto[]> {
    return of([...this.items]);
  }

  crear(payload: EmpleadoPayload): Observable<EmpleadoDto> {
    const nuevo: EmpleadoDto = { id: this.items.length + 1, ...payload, activo: true };
    this.items.push(nuevo);
    return of(nuevo);
  }

  actualizar(id: number, payload: EmpleadoPayload): Observable<EmpleadoDto> {
    const updated: EmpleadoDto = { id, ...payload, activo: true };
    this.items = this.items.map((e) => (e.id === id ? updated : e));
    return of(updated);
  }

  eliminar(id: number): Observable<void> {
    this.items = this.items.filter((e) => e.id !== id);
    return of(undefined);
  }
}

@Injectable()
export class UsuarioRepositoryFake {
  private items: UserSummary[] = [buildTestUser()];

  configure(users: UserSummary[]): void {
    this.items = [...users];
  }

  listar(): Observable<UserSummary[]> {
    return of([...this.items]);
  }

  crear(payload: CreateUsuarioPayload): Observable<UserSummary> {
    const created = buildTestUser({
      id: this.items.length + 1,
      username: payload.username,
      email: payload.email,
      roles: payload.roles,
    });
    this.items.push(created);
    return of(created);
  }

  actualizarRoles(id: number, roles: RoleName[]): Observable<UserSummary> {
    const found = this.items.find((u) => u.id === id) ?? buildTestUser({ id });
    const updated = { ...found, roles };
    this.items = this.items.map((u) => (u.id === id ? updated : u));
    return of(updated);
  }

  actualizarEstado(id: number, activo: boolean, cuentaBloqueada: boolean): Observable<UserSummary> {
    const found = this.items.find((u) => u.id === id) ?? buildTestUser({ id });
    const updated = { ...found, activo, cuentaBloqueada };
    this.items = this.items.map((u) => (u.id === id ? updated : u));
    return of(updated);
  }
}

@Injectable()
export class ProveedorRepositoryFake {
  private items: ProveedorDto[] = [];

  configure(items: ProveedorDto[]): void {
    this.items = [...items];
  }

  listar(): Observable<ProveedorDto[]> {
    return of([...this.items]);
  }

  crear(payload: ProveedorPayload): Observable<ProveedorDto> {
    const created: ProveedorDto = { id: this.items.length + 1, ...payload, activo: true };
    this.items.push(created);
    return of(created);
  }

  actualizar(id: number, payload: ProveedorPayload): Observable<ProveedorDto> {
    const updated: ProveedorDto = { id, ...payload, activo: true };
    this.items = this.items.map((p) => (p.id === id ? updated : p));
    return of(updated);
  }

  eliminar(id: number): Observable<void> {
    this.items = this.items.filter((p) => p.id !== id);
    return of(undefined);
  }
}

@Injectable()
export class ProductoRepositoryFake {
  private items: ProductoDto[] = [];

  configure(items: ProductoDto[]): void {
    this.items = [...items];
  }

  listar(): Observable<ProductoDto[]> {
    return of([...this.items]);
  }

  crear(payload: ProductoPayload, file?: File | null): Observable<ProductoDto> {
    const created: ProductoDto = {
      id: this.items.length + 1,
      sku: payload.sku ?? 'TAZ-001',
      nombre: payload.nombre,
      color: payload.color,
      descripcion: payload.descripcion,
      precio: payload.precio,
      pIva: payload.pIva,
      precioFinal: payload.precio * (1 + payload.pIva),
      stock: payload.stock,
      stockMinimo: payload.stockMinimo,
      stockBajo: payload.stock <= payload.stockMinimo,
      tipo: payload.tipo,
      talla: payload.talla,
      imgPrenda: file?.name ?? '',
      imagenUrl: null,
      idProveedor: payload.idProveedor,
      nombreProveedor: null,
      activo: true,
    };
    this.items.push(created);
    return of(created);
  }

  actualizar(id: number, payload: ProductoPayload): Observable<ProductoDto> {
    const existing = this.items.find((p) => p.id === id);
    const updated: ProductoDto = {
      id,
      sku: payload.sku ?? existing?.sku ?? 'TAZ-001',
      nombre: payload.nombre,
      color: payload.color,
      descripcion: payload.descripcion,
      precio: payload.precio,
      pIva: payload.pIva,
      precioFinal: payload.precio * (1 + payload.pIva),
      stock: payload.stock,
      stockMinimo: payload.stockMinimo,
      stockBajo: payload.stock <= payload.stockMinimo,
      tipo: payload.tipo,
      talla: payload.talla,
      imgPrenda: existing?.imgPrenda ?? 'img.png',
      imagenUrl: existing?.imagenUrl ?? null,
      idProveedor: payload.idProveedor,
      nombreProveedor: existing?.nombreProveedor ?? null,
      activo: true,
    };
    this.items = this.items.map((p) => (p.id === id ? updated : p));
    return of(updated);
  }

  eliminar(id: number): Observable<void> {
    this.items = this.items.filter((p) => p.id !== id);
    return of(undefined);
  }
}

@Injectable()
export class VentaRepositoryFake {
  private items: VentaDto[] = [];
  createdPayloads: CrearVentaPayload[] = [];

  configure(items: VentaDto[]): void {
    this.items = [...items];
  }

  listar(): Observable<VentaDto[]> {
    return of([...this.items]);
  }

  crear(payload: CrearVentaPayload): Observable<VentaDto> {
    this.createdPayloads.push(payload);
    const created: VentaDto = {
      id: this.items.length + 1,
      numeroFactura: `FEV-2026-00000${this.items.length + 1}`,
      fechaVenta: new Date().toISOString(),
      subtotal: 100000,
      totalIva: 19000,
      totalPagado: 119000,
      metodoPago: payload.metodo_pago,
      estado: 'COMPLETADA',
      clienteId: payload.id_cliente,
      clienteNombre: 'Ana Cliente',
      clienteDocumento: 10530001,
      empleadoId: payload.id_empleado,
      empleadoNombre: 'Luis Vendedor',
      detalles: [],
    };
    this.items.unshift(created);
    return of(created);
  }

  anular(id: number): Observable<VentaDto> {
    const found = this.items.find((v) => v.id === id) ?? this.items[0];
    const updated: VentaDto = { ...found, estado: 'ANULADA' };
    this.items = this.items.map((v) => (v.id === id ? updated : v));
    return of(updated);
  }

  descargarFacturaPdf(): Observable<Blob> {
    return of(new Blob(['%PDF-1.4'], { type: 'application/pdf' }));
  }
}

@Injectable()
export class DashboardRepositoryFake {
  private data: DashboardResumenDto = {
    ventasTotales: 12,
    ventasHoy: 3,
    ingresosTotales: 1500000,
    ingresosMes: 450000,
    clientesActivos: 8,
    productosActivos: 15,
    stockBajoCount: 1,
    productosStockBajo: [
      {
        id: 1,
        sku: 'JEAN-01',
        nombre: 'Jean Slim Azul',
        color: 'Azul',
        descripcion: null,
        precio: 100000,
        pIva: 0.19,
        precioFinal: 119000,
        stock: 2,
        stockMinimo: 5,
        stockBajo: true,
        tipo: 'Jean',
        talla: '32',
        imgPrenda: 'jean.png',
        imagenUrl: null,
        idProveedor: null,
        nombreProveedor: null,
        activo: true,
      },
    ],
    ultimasVentas: [],
    topProductos: [],
  };

  configure(resumen: DashboardResumenDto): void {
    this.data = resumen;
  }

  resumen(): Observable<DashboardResumenDto> {
    return of(this.data);
  }
}

@Injectable()
export class PrediccionRepositoryFake {
  predictedValue = 4.25;
  trained = false;

  entrenar(): Observable<string> {
    this.trained = true;
    return of('ENTRENADO');
  }

  predecir(): Observable<number> {
    return of(this.predictedValue);
  }
}

export function provideAuthServiceFake(): Provider[] {
  return [AuthServiceFake, { provide: AuthService, useExisting: AuthServiceFake }];
}

export function provideClienteRepositoryFake(): Provider[] {
  return [ClienteRepositoryFake, { provide: ClienteRepository, useExisting: ClienteRepositoryFake }];
}

export function provideEmpleadoRepositoryFake(): Provider[] {
  return [EmpleadoRepositoryFake, { provide: EmpleadoRepository, useExisting: EmpleadoRepositoryFake }];
}

export function provideUsuarioRepositoryFake(): Provider[] {
  return [UsuarioRepositoryFake, { provide: UsuarioRepository, useExisting: UsuarioRepositoryFake }];
}

export function provideProveedorRepositoryFake(): Provider[] {
  return [ProveedorRepositoryFake, { provide: ProveedorRepository, useExisting: ProveedorRepositoryFake }];
}

export function provideProductoRepositoryFake(): Provider[] {
  return [ProductoRepositoryFake, { provide: ProductoRepository, useExisting: ProductoRepositoryFake }];
}

export function provideVentaRepositoryFake(): Provider[] {
  return [VentaRepositoryFake, { provide: VentaRepository, useExisting: VentaRepositoryFake }];
}

export function provideDashboardRepositoryFake(): Provider[] {
  return [DashboardRepositoryFake, { provide: DashboardRepository, useExisting: DashboardRepositoryFake }];
}

export function providePrediccionRepositoryFake(): Provider[] {
  return [PrediccionRepositoryFake, { provide: PrediccionRepository, useExisting: PrediccionRepositoryFake }];
}

export function provideAllTazyFakes(): Provider[] {
  return [
    ...provideAuthServiceFake(),
    ...provideClienteRepositoryFake(),
    ...provideEmpleadoRepositoryFake(),
    ...provideUsuarioRepositoryFake(),
    ...provideProveedorRepositoryFake(),
    ...provideProductoRepositoryFake(),
    ...provideVentaRepositoryFake(),
    ...provideDashboardRepositoryFake(),
    ...providePrediccionRepositoryFake(),
  ];
}
