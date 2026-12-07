import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnInit,
  PLATFORM_ID,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from '../../core/auth/auth.service';
import { RoleName, UserSummary } from '../../core/auth/auth.models';
import {
  ClienteDto,
  ClienteRepository,
  EmpleadoDto,
  EmpleadoRepository,
  UsuarioRepository,
} from '../../core/repositories/personas.repository';
import { ToastService } from '../../core/ui/toast.service';
import { extractApiError } from '../../core/utils/format.utils';
import { M3Paginator } from '../../shared/ui/m3-paginator/m3-paginator';

type TabKey = 'clientes' | 'empleados' | 'cuentas';
type DirectoryViewMode = 'cards' | 'table';

@Component({
  selector: 'app-usuarios',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, FormsModule, M3Paginator],
  templateUrl: './usuarios.html',
  styleUrl: './usuarios.css',
})
export class Usuarios implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly clienteRepo = inject(ClienteRepository);
  private readonly empleadoRepo = inject(EmpleadoRepository);
  private readonly usuarioRepo = inject(UsuarioRepository);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);

  private readonly personaDialog = viewChild<ElementRef<HTMLDialogElement>>('personaDialog');
  private readonly usuarioDialog = viewChild<ElementRef<HTMLDialogElement>>('usuarioDialog');
  private readonly deleteDialog = viewChild<ElementRef<HTMLDialogElement>>('deleteDialog');

  protected readonly activeTab = signal<TabKey>('clientes');
  protected readonly clientesViewMode = signal<DirectoryViewMode>('cards');
  protected readonly empleadosViewMode = signal<DirectoryViewMode>('cards');

  protected readonly clientes = signal<ClienteDto[]>([]);
  protected readonly empleados = signal<EmpleadoDto[]>([]);
  protected readonly cuentas = signal<UserSummary[]>([]);

  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly saving = signal(false);

  protected readonly filtro = signal('');
  protected readonly page = signal(1);
  protected readonly pageSize = signal(9);
  protected readonly empPage = signal(1);
  protected readonly empPageSize = signal(9);
  protected readonly cuentasPage = signal(1);
  protected readonly cuentasPageSize = signal(10);

  protected readonly modalMode = signal<'cliente' | 'empleado'>('cliente');
  protected readonly editingPersonaId = signal<number | null>(null);
  protected readonly deleteTarget = signal<{ tipo: 'cliente' | 'empleado'; id: number; nombre: string } | null>(null);

  protected readonly canManageClientes = computed(() => this.auth.hasAnyRole(['ADMIN', 'VENDEDOR']));
  protected readonly canViewEmpleados = computed(() => this.auth.hasAnyRole(['ADMIN', 'VENDEDOR']));
  protected readonly isAdmin = computed(() => this.auth.hasAnyRole(['ADMIN']));

  protected readonly clientesFiltrados = computed(() => {
    const q = this.filtro().trim().toLowerCase();
    if (this.activeTab() !== 'clientes' || !q) {
      return this.clientes();
    }
    return this.clientes().filter(
      (c) =>
        c.nombre.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        String(c.n_documento).includes(q)
    );
  });

  protected readonly clientesPaginacion = computed(() => {
    const size = this.pageSize();
    const totalPages = Math.max(1, Math.ceil(this.clientesFiltrados().length / size));
    const current = Math.min(this.page(), totalPages);
    const start = (current - 1) * size;
    return this.clientesFiltrados().slice(start, start + size);
  });

  protected readonly empleadosFiltrados = computed(() => {
    const q = this.filtro().trim().toLowerCase();
    if (this.activeTab() !== 'empleados' || !q) {
      return this.empleados();
    }
    return this.empleados().filter(
      (e) =>
        e.nombre.toLowerCase().includes(q) ||
        e.email.toLowerCase().includes(q) ||
        e.cargo.toLowerCase().includes(q) ||
        String(e.n_documento).includes(q)
    );
  });

  protected readonly empleadosPaginacion = computed(() => {
    const size = this.empPageSize();
    const totalPages = Math.max(1, Math.ceil(this.empleadosFiltrados().length / size));
    const current = Math.min(this.empPage(), totalPages);
    const start = (current - 1) * size;
    return this.empleadosFiltrados().slice(start, start + size);
  });

  protected readonly cuentasPaginacion = computed(() => {
    const size = this.cuentasPageSize();
    const totalPages = Math.max(1, Math.ceil(this.cuentas().length / size));
    const current = Math.min(this.cuentasPage(), totalPages);
    const start = (current - 1) * size;
    return this.cuentas().slice(start, start + size);
  });

  protected readonly personaForm = this.fb.nonNullable.group({
    nombre: ['', [Validators.required, Validators.maxLength(100)]],
    n_documento: [0, [Validators.required, Validators.min(1)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(100)]],
    telefono: ['', [Validators.required, Validators.pattern(/^[0-9+\-\s]{7,15}$/)]],
    direccion: ['', [Validators.required, Validators.maxLength(120)]],
    cargo: ['Vendedor', [Validators.maxLength(60)]],
  });

  protected readonly availableRoles: RoleName[] = ['ADMIN', 'VENDEDOR', 'ALMACEN'];
  protected readonly selectedRoles = signal<RoleName[]>(['VENDEDOR']);
  protected readonly usuarioForm = this.fb.nonNullable.group({
    username: ['', [Validators.required, Validators.minLength(3), Validators.pattern(/^[a-zA-Z0-9._-]+$/)]],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]],
    empleadoId: [''],
  });

  ngOnInit(): void {
    this.cargarTodo();
  }

  protected setTab(tab: TabKey): void {
    this.activeTab.set(tab);
    this.filtro.set('');
    this.page.set(1);
    this.empPage.set(1);
    this.cuentasPage.set(1);
    this.cargarTodo();
  }

  protected setFiltro(value: string): void {
    this.filtro.set(value);
    this.page.set(1);
    this.empPage.set(1);
  }

  protected setClientesViewMode(mode: DirectoryViewMode): void {
    this.clientesViewMode.set(mode);
  }

  protected setEmpleadosViewMode(mode: DirectoryViewMode): void {
    this.empleadosViewMode.set(mode);
  }

  protected onClientesPageSizeChange(size: number): void {
    this.pageSize.set(size);
    this.page.set(1);
  }

  protected onEmpleadosPageSizeChange(size: number): void {
    this.empPageSize.set(size);
    this.empPage.set(1);
  }

  protected onCuentasPageSizeChange(size: number): void {
    this.cuentasPageSize.set(size);
    this.cuentasPage.set(1);
  }

  protected getInitials(nombre: string): string {
    const parts = nombre.trim().split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0].charAt(0)}${parts[1].charAt(0)}`.toUpperCase();
    }
    return (nombre.trim().slice(0, 2) || 'CL').toUpperCase();
  }

  protected copiarCorreo(email: string): void {
    if (isPlatformBrowser(this.platformId) && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(email).catch(() => undefined);
    }
    this.toast.show(`Correo copiado: ${email}`, 'info');
  }

  protected cargarTodo(): void {
    this.loading.set(true);
    this.error.set(null);

    this.clienteRepo.listar(this.activeTab() === 'clientes' ? this.filtro() : '').subscribe({
      next: (list) => {
        this.clientes.set(list);
        this.page.set(1);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(extractApiError(err, 'No se pudieron cargar los clientes'));
        this.loading.set(false);
      },
    });

    if (this.canViewEmpleados()) {
      this.empleadoRepo.listar(this.activeTab() === 'empleados' ? this.filtro() : '').subscribe({
        next: (list) => {
          this.empleados.set(list);
          this.empPage.set(1);
        },
        error: () => undefined,
      });
    }

    if (this.isAdmin()) {
      this.usuarioRepo.listar().subscribe({
        next: (list) => {
          this.cuentas.set(list);
          this.cuentasPage.set(1);
        },
        error: () => undefined,
      });
    }
  }

  protected abrirCrearPersona(tipo: 'cliente' | 'empleado'): void {
    this.modalMode.set(tipo);
    this.editingPersonaId.set(null);
    this.personaForm.reset({
      nombre: '',
      n_documento: 0,
      email: '',
      telefono: '',
      direccion: '',
      cargo: 'Vendedor',
    });
    this.openNativeDialog(this.personaDialog()?.nativeElement);
  }

  protected abrirEditarCliente(c: ClienteDto): void {
    this.modalMode.set('cliente');
    this.editingPersonaId.set(c.id);
    this.personaForm.reset({
      nombre: c.nombre,
      n_documento: c.n_documento,
      email: c.email,
      telefono: c.telefono,
      direccion: c.direccion,
      cargo: 'Vendedor',
    });
    this.openNativeDialog(this.personaDialog()?.nativeElement);
  }

  protected abrirEditarEmpleado(e: EmpleadoDto): void {
    this.modalMode.set('empleado');
    this.editingPersonaId.set(e.id);
    this.personaForm.reset({
      nombre: e.nombre,
      n_documento: e.n_documento,
      email: e.email,
      telefono: e.telefono,
      direccion: e.direccion,
      cargo: e.cargo,
    });
    this.openNativeDialog(this.personaDialog()?.nativeElement);
  }

  protected cerrarPersonaModal(): void {
    this.closeNativeDialog(this.personaDialog()?.nativeElement);
  }

  protected guardarPersona(): void {
    this.personaForm.markAllAsTouched();
    if (this.personaForm.invalid || this.saving()) return;

    const raw = this.personaForm.getRawValue();
    const editingId = this.editingPersonaId();
    this.saving.set(true);

    if (this.modalMode() === 'cliente') {
      const payload = {
        nombre: raw.nombre.trim(),
        n_documento: Number(raw.n_documento),
        email: raw.email.trim(),
        telefono: raw.telefono.trim(),
        direccion: raw.direccion.trim(),
      };
      const req$ = editingId
        ? this.clienteRepo.actualizar(editingId, payload)
        : this.clienteRepo.crear(payload);
      req$.subscribe({
        next: () => {
          this.saving.set(false);
          this.cerrarPersonaModal();
          this.toast.show(editingId ? 'Cliente actualizado' : 'Cliente registrado', 'success');
          this.cargarTodo();
        },
        error: (err) => {
          this.saving.set(false);
          this.toast.show(extractApiError(err, 'No se pudo guardar el cliente'), 'error');
        },
      });
    } else {
      const payload = {
        nombre: raw.nombre.trim(),
        n_documento: Number(raw.n_documento),
        email: raw.email.trim(),
        telefono: raw.telefono.trim(),
        direccion: raw.direccion.trim(),
        cargo: raw.cargo.trim() || 'Vendedor',
      };
      const req$ = editingId
        ? this.empleadoRepo.actualizar(editingId, payload)
        : this.empleadoRepo.crear(payload);
      req$.subscribe({
        next: () => {
          this.saving.set(false);
          this.cerrarPersonaModal();
          this.toast.show(editingId ? 'Empleado actualizado' : 'Empleado registrado', 'success');
          this.cargarTodo();
        },
        error: (err) => {
          this.saving.set(false);
          this.toast.show(extractApiError(err, 'No se pudo guardar el empleado'), 'error');
        },
      });
    }
  }

  protected confirmarEliminarPersona(tipo: 'cliente' | 'empleado', id: number, nombre: string): void {
    this.deleteTarget.set({ tipo, id, nombre });
    this.openNativeDialog(this.deleteDialog()?.nativeElement);
  }

  protected cerrarDelete(): void {
    this.closeNativeDialog(this.deleteDialog()?.nativeElement);
    this.deleteTarget.set(null);
  }

  protected ejecutarDelete(): void {
    const target = this.deleteTarget();
    if (!target || this.saving()) return;
    this.saving.set(true);
    const req$ =
      target.tipo === 'cliente'
        ? this.clienteRepo.eliminar(target.id)
        : this.empleadoRepo.eliminar(target.id);
    req$.subscribe({
      next: () => {
        this.saving.set(false);
        this.cerrarDelete();
        this.toast.show(`Registro "${target.nombre}" desactivado`, 'success');
        this.cargarTodo();
      },
      error: (err) => {
        this.saving.set(false);
        this.toast.show(extractApiError(err, 'No se pudo desactivar el registro'), 'error');
      },
    });
  }

  protected abrirCrearUsuario(): void {
    this.selectedRoles.set(['VENDEDOR']);
    this.usuarioForm.reset({ username: '', email: '', password: '', empleadoId: '' });
    this.openNativeDialog(this.usuarioDialog()?.nativeElement);
  }

  protected cerrarUsuarioModal(): void {
    this.closeNativeDialog(this.usuarioDialog()?.nativeElement);
  }

  protected toggleRoleSelection(role: RoleName): void {
    this.selectedRoles.update((current) =>
      current.includes(role) ? current.filter((r) => r !== role) : [...current, role]
    );
  }

  protected guardarUsuario(): void {
    this.usuarioForm.markAllAsTouched();
    if (this.usuarioForm.invalid || this.selectedRoles().length === 0 || this.saving()) {
      return;
    }
    const raw = this.usuarioForm.getRawValue();
    this.saving.set(true);
    this.usuarioRepo
      .crear({
        username: raw.username.trim(),
        email: raw.email.trim(),
        password: raw.password,
        roles: this.selectedRoles(),
        empleadoId: raw.empleadoId ? Number(raw.empleadoId) : null,
      })
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.cerrarUsuarioModal();
          this.toast.show('Cuenta de usuario creada', 'success');
          this.cargarTodo();
        },
        error: (err) => {
          this.saving.set(false);
          this.toast.show(extractApiError(err, 'No se pudo crear la cuenta'), 'error');
        },
      });
  }

  protected alternarEstadoCuenta(cuenta: UserSummary): void {
    this.usuarioRepo.actualizarEstado(cuenta.id, !cuenta.activo, cuenta.cuentaBloqueada).subscribe({
      next: () => {
        this.toast.show(
          `Cuenta ${cuenta.username} ${cuenta.activo ? 'desactivada' : 'activada'}`,
          'success'
        );
        this.cargarTodo();
      },
      error: (err) => {
        this.toast.show(extractApiError(err, 'No se pudo actualizar el estado'), 'error');
      },
    });
  }

  private openNativeDialog(dialog?: HTMLDialogElement): void {
    if (!dialog) return;
    if (typeof dialog.showModal === 'function') {
      dialog.showModal();
    } else {
      dialog.setAttribute('open', '');
    }
  }

  private closeNativeDialog(dialog?: HTMLDialogElement): void {
    if (!dialog) return;
    if (typeof dialog.close === 'function') {
      dialog.close();
    } else {
      dialog.removeAttribute('open');
    }
  }
}
