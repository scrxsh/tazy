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
import { ProveedorDto, ProveedorPayload, ProveedorRepository } from '../../core/repositories/catalogo.repository';
import { AuthService } from '../../core/auth/auth.service';
import { ToastService } from '../../core/ui/toast.service';
import { extractApiError } from '../../core/utils/format.utils';
import { M3Paginator } from '../../shared/ui/m3-paginator/m3-paginator';

type ProveedoresViewMode = 'cards' | 'table';

@Component({
  selector: 'app-proveedores',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, FormsModule, M3Paginator],
  templateUrl: './proveedores.html',
})
export class Proveedores implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly proveedorRepo = inject(ProveedorRepository);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);

  private readonly formDialog = viewChild<ElementRef<HTMLDialogElement>>('formDialog');
  private readonly deleteDialog = viewChild<ElementRef<HTMLDialogElement>>('deleteDialog');

  protected readonly proveedores = signal<ProveedorDto[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly saving = signal(false);
  protected readonly viewMode = signal<ProveedoresViewMode>('cards');
  protected readonly filtro = signal('');
  protected readonly page = signal(1);
  protected readonly pageSize = signal(9);
  protected readonly editing = signal<ProveedorDto | null>(null);
  protected readonly deleting = signal<ProveedorDto | null>(null);

  protected readonly canEdit = computed(() => this.auth.hasAnyRole(['ADMIN', 'ALMACEN']));

  protected readonly proveedoresFiltrados = computed(() => {
    const q = this.filtro().trim().toLowerCase();
    if (!q) return this.proveedores();
    return this.proveedores().filter(
      (item) =>
        item.nombreEmpresa.toLowerCase().includes(q) ||
        item.encargado.toLowerCase().includes(q) ||
        item.correo.toLowerCase().includes(q) ||
        (item.nit ?? '').toLowerCase().includes(q)
    );
  });

  protected readonly proveedoresPaginados = computed(() => {
    const size = this.pageSize();
    const totalPages = Math.max(1, Math.ceil(this.proveedoresFiltrados().length / size));
    const current = Math.min(this.page(), totalPages);
    const start = (current - 1) * size;
    return this.proveedoresFiltrados().slice(start, start + size);
  });

  protected readonly form = this.fb.nonNullable.group({
    nombreEmpresa: ['', [Validators.required, Validators.maxLength(100)]],
    nit: ['', [Validators.maxLength(30)]],
    encargado: ['', [Validators.required, Validators.maxLength(100)]],
    telefono: ['', [Validators.pattern(/^$|^[0-9+\-\s]{7,15}$/)]],
    correo: ['', [Validators.required, Validators.email, Validators.maxLength(100)]],
    direccion: ['', [Validators.required, Validators.maxLength(120)]],
  });

  ngOnInit(): void {
    this.cargar();
  }

  protected setFiltro(value: string): void {
    this.filtro.set(value);
    this.page.set(1);
  }

  protected onPageSizeChange(size: number): void {
    this.pageSize.set(size);
    this.page.set(1);
  }

  protected getInitials(empresa: string): string {
    const parts = empresa.trim().split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0].charAt(0)}${parts[1].charAt(0)}`.toUpperCase();
    }
    return (empresa.trim().slice(0, 2) || 'PR').toUpperCase();
  }

  protected copiarCorreo(correo: string): void {
    if (isPlatformBrowser(this.platformId) && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(correo).catch(() => undefined);
    }
    this.toast.show(`Correo copiado: ${correo}`, 'info');
  }

  protected cargar(): void {
    this.loading.set(true);
    this.error.set(null);
    this.proveedorRepo.listar(this.filtro()).subscribe({
      next: (list) => {
        this.proveedores.set(list);
        this.page.set(1);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(extractApiError(err, 'No se pudieron cargar los proveedores'));
        this.loading.set(false);
      },
    });
  }

  protected abrirCrear(): void {
    this.editing.set(null);
    this.form.reset({ nombreEmpresa: '', nit: '', encargado: '', telefono: '', correo: '', direccion: '' });
    this.openNativeDialog(this.formDialog()?.nativeElement);
  }

  protected abrirEditar(item: ProveedorDto): void {
    this.editing.set(item);
    this.form.reset({
      nombreEmpresa: item.nombreEmpresa,
      nit: item.nit ?? '',
      encargado: item.encargado,
      telefono: item.telefono ?? '',
      correo: item.correo,
      direccion: item.direccion,
    });
    this.openNativeDialog(this.formDialog()?.nativeElement);
  }

  protected cerrarFormulario(): void {
    this.closeNativeDialog(this.formDialog()?.nativeElement);
  }

  protected guardar(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.saving()) return;

    const raw = this.form.getRawValue();
    const payload: ProveedorPayload = {
      nombreEmpresa: raw.nombreEmpresa.trim(),
      nit: raw.nit.trim() || null,
      encargado: raw.encargado.trim(),
      telefono: raw.telefono.trim() || null,
      correo: raw.correo.trim(),
      direccion: raw.direccion.trim(),
    };

    const current = this.editing();
    this.saving.set(true);
    const req$ = current
      ? this.proveedorRepo.actualizar(current.id, payload)
      : this.proveedorRepo.crear(payload);

    req$.subscribe({
      next: () => {
        this.saving.set(false);
        this.cerrarFormulario();
        this.toast.show(current ? 'Proveedor actualizado' : 'Proveedor creado', 'success');
        this.cargar();
      },
      error: (err) => {
        this.saving.set(false);
        this.toast.show(extractApiError(err, 'No se pudo guardar el proveedor'), 'error');
      },
    });
  }

  protected confirmarEliminar(item: ProveedorDto): void {
    this.deleting.set(item);
    this.openNativeDialog(this.deleteDialog()?.nativeElement);
  }

  protected cerrarEliminar(): void {
    this.closeNativeDialog(this.deleteDialog()?.nativeElement);
    this.deleting.set(null);
  }

  protected ejecutarEliminar(): void {
    const item = this.deleting();
    if (!item || this.saving()) return;
    this.saving.set(true);
    this.proveedorRepo.eliminar(item.id).subscribe({
      next: () => {
        this.saving.set(false);
        this.cerrarEliminar();
        this.toast.show(`Proveedor "${item.nombreEmpresa}" desactivado`, 'success');
        this.cargar();
      },
      error: (err) => {
        this.saving.set(false);
        this.toast.show(extractApiError(err, 'No se pudo eliminar el proveedor'), 'error');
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
