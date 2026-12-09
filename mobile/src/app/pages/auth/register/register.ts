import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from '@ng-native/components';
import { NgIcon } from '@ng-native/icons';
import {
  NativeHeader,
  NativeNavigation,
  NativeRouterLink,
  ScreenSafeAreaView,
} from '@ng-native/router';
import { getDefaultRouteForRoles } from '../../../core/auth/auth.guards';
import { AuthService } from '../../../core/auth/auth.service';
import { ToastService } from '../../../core/ui/toast.service';
import { extractApiError } from '../../../core/utils/format.utils';

@Component({
  selector: 'app-register',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ActivityIndicator,
    NativeHeader,
    NativeRouterLink,
    NgIcon,
    Pressable,
    ScreenSafeAreaView,
    ScrollView,
    Text,
    TextInput,
    View,
  ],
  template: `
    <native-header title="Crear cuenta" />
    <screen-safe-area-view class="screen">
      <scroll-view class="scroll" keyboardShouldPersistTaps="handled">
        <view class="container">
          <view class="card">
            <view class="header-row">
              <view class="badge">
                <ng-icon name="lucideUserPlus" [size]="20" color="#ffffff" />
              </view>
              <view class="header-copy">
                <text class="heading">Únete a Tazy-SM</text>
                <text class="subheading">Elige acceso como Cliente o Vendedor</text>
              </view>
            </view>

            @if (errorMessage()) {
              <view class="error-box" accessibilityRole="alert">
                <ng-icon name="lucideAlertTriangle" [size]="18" color="#ba1a1a" />
                <text class="error-text">{{ errorMessage() }}</text>
              </view>
            }

            <view class="field">
              <text class="label">Tipo de cuenta</text>
              <view class="role-grid">
                <pressable
                  accessibilityRole="button"
                  class="role-card"
                  [class.role-card--active]="selectedRole() === 'CLIENTE'"
                  (press)="selectedRole.set('CLIENTE')"
                >
                  <text
                    class="role-title"
                    [class.role-text--active]="selectedRole() === 'CLIENTE'"
                  >
                    Cliente
                  </text>
                  <text class="role-desc">Catálogo de prendas</text>
                </pressable>
                <pressable
                  accessibilityRole="button"
                  class="role-card"
                  [class.role-card--active]="selectedRole() === 'VENDEDOR'"
                  (press)="selectedRole.set('VENDEDOR')"
                >
                  <text
                    class="role-title"
                    [class.role-text--active]="selectedRole() === 'VENDEDOR'"
                  >
                    Vendedor
                  </text>
                  <text class="role-desc">Caja POS y prendas</text>
                </pressable>
              </view>
            </view>

            <view class="field">
              <text class="label">Usuario</text>
              <text-input
                class="input"
                placeholder="Ej. camila_style"
                placeholderTextColor="#757780"
                autoCapitalize="none"
                [autoCorrect]="false"
                [value]="username()"
                (changeText)="username.set($event)"
                (touch)="touched.set(true)"
              />
              @if (touched() && !isUsernameValid()) {
                <text class="field-error">Mínimo 3 caracteres (letras, números, . _ -).</text>
              }
            </view>

            <view class="field">
              <text class="label">Correo electrónico</text>
              <text-input
                class="input"
                placeholder="correo@empresa.com"
                placeholderTextColor="#757780"
                autoCapitalize="none"
                keyboardType="email-address"
                [autoCorrect]="false"
                [value]="email()"
                (changeText)="email.set($event)"
                (touch)="touched.set(true)"
              />
              @if (touched() && !isEmailValid()) {
                <text class="field-error">Ingresa un correo electrónico válido.</text>
              }
            </view>

            <view class="field">
              <text class="label">Contraseña</text>
              <text-input
                class="input"
                placeholder="Mínimo 8 caracteres"
                placeholderTextColor="#757780"
                autoCapitalize="none"
                [autoCorrect]="false"
                [secureTextEntry]="true"
                [value]="password()"
                (changeText)="password.set($event)"
                (touch)="touched.set(true)"
                (submitEditing)="submit()"
              />
              @if (touched() && password().length < 8) {
                <text class="field-error">Debe tener al menos 8 caracteres.</text>
              }
            </view>

            <pressable
              accessibilityRole="button"
              class="primary-btn"
              [disabled]="submitting()"
              (press)="submit()"
            >
              @if (submitting()) {
                <activity-indicator size="small" color="#ffffff" />
                <text class="primary-btn-text">Creando cuenta...</text>
              } @else {
                <text class="primary-btn-text">Crear cuenta</text>
              }
            </pressable>

            <view class="footer-row">
              <text class="muted">¿Ya tienes una cuenta?</text>
              <text pressable class="link-text" nativeRouterLink="/login" [replace]="true">
                Inicia sesión
              </text>
            </view>
          </view>
        </view>
      </scroll-view>
    </screen-safe-area-view>
  `,
  styles: `
    :host {
      flex: 1;
    }
    .screen {
      flex: 1;
      background-color: var(--md-sys-color-surface);
    }
    .scroll {
      flex: 1;
    }
    .container {
      padding: 20px;
    }
    .card {
      background-color: var(--md-sys-color-surface-container-low);
      border-radius: 24px;
      padding: 20px;
      border-width: 1px;
      border-color: var(--md-sys-color-outline-variant);
      gap: 14px;
    }
    .header-row {
      flex-direction: row;
      align-items: center;
      gap: 12px;
    }
    .badge {
      width: 44px;
      height: 44px;
      border-radius: 14px;
      background-color: var(--md-sys-color-primary);
      align-items: center;
      justify-content: center;
    }
    .header-copy {
      gap: 2px;
    }
    .heading {
      font-size: 19px;
      font-weight: 700;
      color: var(--md-sys-color-on-surface);
    }
    .subheading {
      font-size: 12px;
      color: var(--md-sys-color-on-surface-variant);
    }
    .error-box {
      flex-direction: row;
      align-items: center;
      gap: 8px;
      background-color: var(--md-sys-color-error-container);
      padding: 12px;
      border-radius: 12px;
    }
    .error-text {
      flex: 1;
      font-size: 13px;
      color: var(--md-sys-color-on-error-container);
    }
    .field {
      gap: 6px;
    }
    .label {
      font-size: 13px;
      font-weight: 600;
      color: var(--md-sys-color-on-surface);
    }
    .role-grid {
      flex-direction: row;
      gap: 10px;
    }
    .role-card {
      flex: 1;
      padding: 12px;
      border-radius: 14px;
      border-width: 1px;
      border-color: var(--md-sys-color-outline-variant);
      background-color: var(--md-sys-color-surface-container-lowest);
      gap: 2px;
    }
    .role-card--active {
      border-color: var(--md-sys-color-primary);
      background-color: var(--md-sys-color-primary-container);
    }
    .role-title {
      font-size: 14px;
      font-weight: 700;
      color: var(--md-sys-color-on-surface);
    }
    .role-text--active {
      color: var(--md-sys-color-on-primary-container);
    }
    .role-desc {
      font-size: 11px;
      color: var(--md-sys-color-on-surface-variant);
    }
    .input {
      min-height: 46px;
      border-radius: 12px;
      border-width: 1px;
      border-color: var(--md-sys-color-outline);
      background-color: var(--md-sys-color-surface-container-lowest);
      padding: 10px 14px;
      font-size: 15px;
      color: var(--md-sys-color-on-surface);
    }
    .field-error {
      font-size: 12px;
      color: var(--md-sys-color-error);
    }
    .primary-btn {
      flex-direction: row;
      align-items: center;
      justify-content: center;
      gap: 8px;
      min-height: 48px;
      border-radius: 24px;
      background-color: var(--md-sys-color-primary);
      padding: 12px 20px;
      margin-top: 4px;
    }
    .primary-btn-text {
      font-size: 15px;
      font-weight: 600;
      color: var(--md-sys-color-on-primary);
    }
    .footer-row {
      flex-direction: row;
      justify-content: center;
      gap: 6px;
      margin-top: 4px;
    }
    .muted {
      font-size: 13px;
      color: var(--md-sys-color-on-surface-variant);
    }
    .link-text {
      font-size: 13px;
      font-weight: 700;
      color: var(--md-sys-color-primary);
    }
  `,
})
export class RegisterPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly nativeNav = inject(NativeNavigation, { optional: true });
  private readonly toast = inject(ToastService);

  protected readonly selectedRole = signal<'CLIENTE' | 'VENDEDOR'>('CLIENTE');
  protected readonly username = signal('');
  protected readonly email = signal('');
  protected readonly password = signal('');
  protected readonly touched = signal(false);
  protected readonly submitting = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  protected isUsernameValid(): boolean {
    return /^[a-zA-Z0-9._-]{3,}$/.test(this.username().trim());
  }

  protected isEmailValid(): boolean {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.email().trim());
  }

  protected submit(): void {
    this.touched.set(true);
    if (
      !this.isUsernameValid() ||
      !this.isEmailValid() ||
      this.password().length < 8 ||
      this.submitting()
    ) {
      return;
    }

    this.submitting.set(true);
    this.errorMessage.set(null);

    this.auth
      .register({
        username: this.username().trim(),
        email: this.email().trim(),
        password: this.password(),
        rol: this.selectedRole(),
      })
      .subscribe({
        next: (res) => {
          this.submitting.set(false);
          this.toast.show(`Cuenta creada para ${res.user.username}`, 'success');
          const target = getDefaultRouteForRoles(res.user.roles);
          if (this.nativeNav) {
            void this.nativeNav.reset([target]);
          } else {
            void this.router.navigate([target], { replaceUrl: true });
          }
        },
        error: (err) => {
          this.submitting.set(false);
          this.errorMessage.set(extractApiError(err, 'No se pudo completar el registro'));
        },
      });
  }
}
