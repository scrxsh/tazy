import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';
import { getDefaultRouteForRoles } from '../../../common/layout/config/navigation.config';
import { ThemeService } from '../../../core/theme/theme.service';
import { ToastService } from '../../../core/ui/toast.service';
import { extractApiError } from '../../../core/utils/format.utils';

@Component({
  selector: 'app-login',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <div class="flex min-h-screen flex-col justify-center bg-surface px-4 py-10 text-on-surface">
      <div class="mx-auto w-full max-w-md rounded-3xl bg-surface-container-low p-6 sm:p-8 border border-outline-variant m3-dialog-enter">
        <div class="mb-6 flex items-center justify-between">
          <div class="flex items-center gap-3">
            <span class="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-primary text-on-primary">
              <span class="material-icons-outlined text-2xl" aria-hidden="true">storefront</span>
            </span>
            <div>
              <h1 class="text-xl font-bold tracking-tight">Tazy-SM</h1>
              <p class="text-xs text-on-surface-variant">Gestión Textil y Punto de Venta</p>
            </div>
          </div>

          <button
            type="button"
            (click)="theme.toggle()"
            class="inline-flex h-10 w-10 items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-container-high"
            [attr.aria-label]="theme.dark() ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'"
          >
            <span class="material-icons-outlined text-xl" aria-hidden="true">
              {{ theme.dark() ? 'light_mode' : 'dark_mode' }}
            </span>
          </button>
        </div>

        <h2 class="text-2xl font-bold tracking-tight">Iniciar sesión</h2>
        <p class="mt-1 text-sm text-on-surface-variant">
          Ingresa con tu usuario o correo electrónico registrado.
        </p>

        @if (errorMessage()) {
          <div
            role="alert"
            class="mt-4 flex items-start gap-2.5 rounded-xl bg-error-container px-4 py-3 text-sm text-on-error-container"
          >
            <span class="material-icons-outlined text-lg shrink-0" aria-hidden="true">error_outline</span>
            <span>{{ errorMessage() }}</span>
          </div>
        }

        <form [formGroup]="form" (ngSubmit)="submit()" class="mt-6 space-y-4" novalidate>
          <div>
            <label for="login-username" class="mb-1.5 block text-sm font-medium text-on-surface">
              Usuario o correo
            </label>
            <input
              id="login-username"
              type="text"
              formControlName="username"
              autocomplete="username"
              placeholder="Ej. admin o admin@tazy.local"
              class="min-h-11 w-full rounded-xl border border-outline bg-surface-container-lowest px-3.5 py-2.5 text-sm text-on-surface placeholder:text-on-surface-variant/60 focus:border-primary"
              [attr.aria-invalid]="showError('username')"
            />
            @if (showError('username')) {
              <p class="mt-1 text-xs text-error">Ingresa tu usuario o correo electrónico.</p>
            }
          </div>

          <div>
            <label for="login-password" class="mb-1.5 block text-sm font-medium text-on-surface">
              Contraseña
            </label>
            <div class="relative">
              <input
                id="login-password"
                [type]="showPassword() ? 'text' : 'password'"
                formControlName="password"
                autocomplete="current-password"
                placeholder="••••••••"
                class="min-h-11 w-full rounded-xl border border-outline bg-surface-container-lowest py-2.5 pl-3.5 pr-11 text-sm text-on-surface placeholder:text-on-surface-variant/60 focus:border-primary"
                [attr.aria-invalid]="showError('password')"
              />
              <button
                type="button"
                (click)="togglePassword()"
                class="absolute inset-y-0 right-1 my-auto inline-flex h-9 w-9 items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-container-high"
                [attr.aria-label]="showPassword() ? 'Ocultar contraseña' : 'Mostrar contraseña'"
              >
                <span class="material-icons-outlined text-xl" aria-hidden="true">
                  {{ showPassword() ? 'visibility_off' : 'visibility' }}
                </span>
              </button>
            </div>
            @if (showError('password')) {
              <p class="mt-1 text-xs text-error">La contraseña es obligatoria.</p>
            }
          </div>

          <button
            type="submit"
            [disabled]="submitting()"
            class="mt-2 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-on-primary hover:opacity-95 disabled:opacity-60 transition-opacity"
          >
            @if (submitting()) {
              <span>Verificando credenciales...</span>
            } @else {
              <span class="material-icons-outlined text-lg" aria-hidden="true">login</span>
              <span>Entrar al sistema</span>
            }
          </button>
        </form>

        <p class="mt-6 text-center text-sm text-on-surface-variant">
          ¿No tienes cuenta?
          <a routerLink="/register" class="font-semibold text-primary underline underline-offset-4">
            Regístrate aquí
          </a>
        </p>

        <div class="mt-4 border-t border-outline-variant pt-4">
          <a
            routerLink="/tienda"
            class="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-full border border-outline-variant bg-surface-container-lowest px-5 text-xs font-semibold text-on-surface hover:bg-surface-container-high transition-colors"
          >
            <span class="material-icons-outlined text-base text-primary" aria-hidden="true">storefront</span>
            <span>Explorar tienda sin registro (Invitado)</span>
          </a>
        </div>
      </div>
    </div>
  `,
})
export class Login {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  protected readonly theme = inject(ThemeService);

  protected readonly submitting = signal(false);
  protected readonly showPassword = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly form = this.fb.nonNullable.group({
    username: ['', [Validators.required]],
    password: ['', [Validators.required]],
  });

  protected showError(controlName: 'username' | 'password'): boolean {
    const c = this.form.controls[controlName];
    return c.invalid && (c.touched || c.dirty);
  }

  protected togglePassword(): void {
    this.showPassword.update((v) => !v);
  }

  protected submit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.submitting()) {
      return;
    }
    this.submitting.set(true);
    this.errorMessage.set(null);

    this.auth.login(this.form.getRawValue()).subscribe({
      next: (res) => {
        this.submitting.set(false);
        this.toast.show(`Bienvenido, ${res.user.username}`, 'success');
        void this.router.navigate([getDefaultRouteForRoles(res.user.roles)]);
      },
      error: (err) => {
        this.submitting.set(false);
        this.errorMessage.set(extractApiError(err, 'Usuario o contraseña incorrectos'));
      },
    });
  }
}
