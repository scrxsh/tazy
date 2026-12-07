import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { getDefaultRouteForRoles } from '../../../common/layout/config/navigation.config';
import { ToastService } from '../../../core/ui/toast.service';
import { extractApiError } from '../../../core/utils/format.utils';

@Component({
  selector: 'app-register',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <div class="flex min-h-screen flex-col justify-center bg-surface px-4 py-10 text-on-surface">
      <div class="mx-auto w-full max-w-md rounded-3xl bg-surface-container-low p-6 sm:p-8 border border-outline-variant m3-dialog-enter">
        <div class="mb-5 flex items-center gap-3">
          <span class="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-primary text-on-primary">
            <span class="material-icons-outlined text-2xl" aria-hidden="true">person_add</span>
          </span>
          <div>
            <h1 class="text-xl font-bold tracking-tight">Crear cuenta en Tazy-SM</h1>
            <p class="text-xs text-on-surface-variant">Elige acceso a tienda online o equipo de ventas</p>
          </div>
        </div>

        @if (errorMessage()) {
          <div
            role="alert"
            class="mb-4 flex items-start gap-2.5 rounded-xl bg-error-container px-4 py-3 text-sm text-on-error-container"
          >
            <span class="material-icons-outlined text-lg shrink-0" aria-hidden="true">error_outline</span>
            <span>{{ errorMessage() }}</span>
          </div>
        }

        <form [formGroup]="form" (ngSubmit)="submit()" class="space-y-4" novalidate>
          <fieldset>
            <legend class="mb-1.5 text-sm font-medium">Tipo de cuenta</legend>
            <div class="grid grid-cols-2 gap-2">
              <button
                type="button"
                (click)="selectedRole.set('CLIENTE')"
                [attr.aria-pressed]="selectedRole() === 'CLIENTE'"
                class="flex flex-col items-start rounded-2xl border p-3 text-left transition-colors cursor-pointer"
                [class]="
                  selectedRole() === 'CLIENTE'
                    ? 'border-primary bg-primary-container text-on-primary-container'
                    : 'border-outline-variant bg-surface-container-lowest text-on-surface hover:bg-surface-container-high'
                "
              >
                <span class="text-xs font-bold">Cliente</span>
                <span class="text-[11px] opacity-80">Catálogo y tienda</span>
              </button>
              <button
                type="button"
                (click)="selectedRole.set('VENDEDOR')"
                [attr.aria-pressed]="selectedRole() === 'VENDEDOR'"
                class="flex flex-col items-start rounded-2xl border p-3 text-left transition-colors cursor-pointer"
                [class]="
                  selectedRole() === 'VENDEDOR'
                    ? 'border-primary bg-primary-container text-on-primary-container'
                    : 'border-outline-variant bg-surface-container-lowest text-on-surface hover:bg-surface-container-high'
                "
              >
                <span class="text-xs font-bold">Vendedor</span>
                <span class="text-[11px] opacity-80">Caja POS y prendas</span>
              </button>
            </div>
          </fieldset>

          <div>
            <label for="reg-username" class="mb-1.5 block text-sm font-medium">Usuario</label>
            <input
              id="reg-username"
              type="text"
              formControlName="username"
              autocomplete="username"
              placeholder="Ej. camila_style"
              class="min-h-11 w-full rounded-xl border border-outline bg-surface-container-lowest px-3.5 py-2.5 text-sm focus:border-primary"
            />
            @if (form.controls.username.invalid && form.controls.username.touched) {
              <p class="mt-1 text-xs text-error">Mínimo 3 caracteres (solo letras, números, punto, guión).</p>
            }
          </div>

          <div>
            <label for="reg-email" class="mb-1.5 block text-sm font-medium">Correo electrónico</label>
            <input
              id="reg-email"
              type="email"
              formControlName="email"
              autocomplete="email"
              placeholder="correo@empresa.com"
              class="min-h-11 w-full rounded-xl border border-outline bg-surface-container-lowest px-3.5 py-2.5 text-sm focus:border-primary"
            />
            @if (form.controls.email.invalid && form.controls.email.touched) {
              <p class="mt-1 text-xs text-error">Ingresa un correo electrónico válido.</p>
            }
          </div>

          <div>
            <label for="reg-password" class="mb-1.5 block text-sm font-medium">Contraseña</label>
            <input
              id="reg-password"
              type="password"
              formControlName="password"
              autocomplete="new-password"
              placeholder="Mínimo 8 caracteres"
              class="min-h-11 w-full rounded-xl border border-outline bg-surface-container-lowest px-3.5 py-2.5 text-sm focus:border-primary"
            />
            @if (form.controls.password.invalid && form.controls.password.touched) {
              <p class="mt-1 text-xs text-error">La contraseña debe tener al menos 8 caracteres.</p>
            }
          </div>

          <button
            type="submit"
            [disabled]="submitting()"
            class="mt-2 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-on-primary hover:opacity-95 disabled:opacity-60 cursor-pointer"
          >
            {{ submitting() ? 'Creando cuenta...' : 'Crear cuenta' }}
          </button>
        </form>

        <p class="mt-5 text-center text-sm text-on-surface-variant">
          ¿Ya tienes una cuenta?
          <a routerLink="/login" class="font-semibold text-primary underline underline-offset-4">
            Inicia sesión
          </a>
        </p>

        <div class="mt-4 border-t border-outline-variant pt-4">
          <a
            routerLink="/tienda"
            class="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-full border border-outline-variant bg-surface-container-lowest px-5 text-xs font-semibold text-on-surface hover:bg-surface-container-high transition-colors"
          >
            <span class="material-icons-outlined text-base text-primary" aria-hidden="true">storefront</span>
            <span>Ver tienda sin registrarme</span>
          </a>
        </div>
      </div>
    </div>
  `,
})
export class Register {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  protected readonly submitting = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly selectedRole = signal<'CLIENTE' | 'VENDEDOR'>('CLIENTE');

  protected readonly form = this.fb.nonNullable.group({
    username: ['', [Validators.required, Validators.minLength(3), Validators.pattern(/^[a-zA-Z0-9._-]+$/)]],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]],
  });

  protected submit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.submitting()) {
      return;
    }
    this.submitting.set(true);
    this.errorMessage.set(null);

    this.auth.register({ ...this.form.getRawValue(), rol: this.selectedRole() }).subscribe({
      next: (res) => {
        this.submitting.set(false);
        this.toast.show(`Cuenta creada para ${res.user.username}`, 'success');
        void this.router.navigate([getDefaultRouteForRoles(res.user.roles)]);
      },
      error: (err) => {
        this.submitting.set(false);
        this.errorMessage.set(extractApiError(err, 'No se pudo completar el registro'));
      },
    });
  }
}
