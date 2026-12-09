import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import {
  ActivityIndicator,
  Pressable,
  SafeAreaView,
  ScrollView,
  Text,
  TextInput,
  View,
} from '@ng-native/components';
import { NgIcon } from '@ng-native/icons';
import { NativeHeader, NativeNavigation, NativeRouterLink } from '@ng-native/router';
import { getDefaultRouteForRoles } from '../../../core/auth/auth.guards';
import { AuthService } from '../../../core/auth/auth.service';
import { ApiConfigService } from '../../../core/config/api-config.service';
import { ToastService } from '../../../core/ui/toast.service';
import { extractApiError } from '../../../core/utils/format.utils';

@Component({
  selector: 'app-login',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ActivityIndicator,
    NativeHeader,
    NativeRouterLink,
    NgIcon,
    Pressable,
    SafeAreaView,
    ScrollView,
    Text,
    TextInput,
    View,
  ],
  template: `
    <native-header [hidden]="true" />
    <safe-area-view class="screen">
      <scroll-view class="scroll" keyboardShouldPersistTaps="handled">
        <view class="container">
          <view class="brand-row">
            <view class="brand-badge">
              <ng-icon name="lucideStore" [size]="24" color="#ffffff" />
            </view>
            <view class="brand-copy">
              <text class="brand-title">Tazy-SM</text>
              <text class="brand-subtitle">Gestión Textil y Punto de Venta</text>
            </view>
          </view>

          <view class="card">
            <text class="heading">Iniciar sesión</text>
            <text class="subheading">Ingresa con tu usuario o correo electrónico registrado.</text>

            @if (errorMessage()) {
              <view class="error-box" accessibilityRole="alert">
                <ng-icon name="lucideAlertTriangle" [size]="18" color="#ba1a1a" />
                <text class="error-text">{{ errorMessage() }}</text>
              </view>
            }

            <view class="field">
              <text class="label">Usuario o correo</text>
              <text-input
                class="input"
                placeholder="Ej. admin o admin@tazy.local"
                placeholderTextColor="#757780"
                autoCapitalize="none"
                [autoCorrect]="false"
                returnKeyType="next"
                [value]="username()"
                (changeText)="username.set($event)"
                (touch)="usernameTouched.set(true)"
              />
              @if (usernameTouched() && !username().trim()) {
                <text class="field-error">Ingresa tu usuario o correo electrónico.</text>
              }
            </view>

            <view class="field">
              <text class="label">Contraseña</text>
              <view class="password-row">
                <text-input
                  class="input input-password"
                  placeholder="••••••••"
                  placeholderTextColor="#757780"
                  autoCapitalize="none"
                  [autoCorrect]="false"
                  [secureTextEntry]="!showPassword()"
                  returnKeyType="done"
                  [value]="password()"
                  (changeText)="password.set($event)"
                  (touch)="passwordTouched.set(true)"
                  (submitEditing)="submit()"
                />
                <pressable
                  accessibilityRole="button"
                  accessibilityLabel="Mostrar u ocultar contraseña"
                  class="eye-btn"
                  (press)="showPassword.set(!showPassword())"
                >
                  <ng-icon
                    [name]="showPassword() ? 'lucideEyeOff' : 'lucideEye'"
                    [size]="18"
                    color="#44464f"
                  />
                </pressable>
              </view>
              @if (passwordTouched() && !password()) {
                <text class="field-error">La contraseña es obligatoria.</text>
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
                <text class="primary-btn-text">Verificando credenciales...</text>
              } @else {
                <ng-icon name="lucideLogIn" [size]="18" color="#ffffff" />
                <text class="primary-btn-text">Entrar al sistema</text>
              }
            </pressable>

            <view class="register-row">
              <text class="muted">¿No tienes cuenta?</text>
              <text pressable class="link-text" nativeRouterLink="/register">
                Regístrate aquí
              </text>
            </view>
          </view>

          <view class="server-card">
            <pressable
              accessibilityRole="button"
              class="server-header"
              (press)="showServerConfig.set(!showServerConfig())"
            >
              <view class="server-title-row">
                <ng-icon name="lucideServer" [size]="16" color="#2653b5" />
                <text class="server-title">Servidor API</text>
              </view>
              <text class="server-toggle">
                {{ showServerConfig() ? 'Ocultar' : 'Cambiar IP' }}
              </text>
            </pressable>
            <text class="server-current">{{ apiConfig.apiUrl() }}</text>

            @if (showServerConfig()) {
              <view class="server-editor">
                <text-input
                  class="input"
                  placeholder="http://192.168.1.100:8080"
                  placeholderTextColor="#757780"
                  autoCapitalize="none"
                  keyboardType="url"
                  [autoCorrect]="false"
                  [value]="apiUrlDraft()"
                  (changeText)="apiUrlDraft.set($event)"
                />
                @if (apiError()) {
                  <text class="field-error">{{ apiError() }}</text>
                }
                <pressable accessibilityRole="button" class="secondary-btn" (press)="saveApiUrl()">
                  <text class="secondary-btn-text">Guardar URL del servidor</text>
                </pressable>
              </view>
            }
          </view>
        </view>
      </scroll-view>
    </safe-area-view>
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
      padding: 24px 20px 36px 20px;
      gap: 18px;
    }
    .brand-row {
      flex-direction: row;
      align-items: center;
      gap: 12px;
      margin-top: 8px;
    }
    .brand-badge {
      width: 48px;
      height: 48px;
      border-radius: 16px;
      background-color: var(--md-sys-color-primary);
      align-items: center;
      justify-content: center;
    }
    .brand-copy {
      gap: 2px;
    }
    .brand-title {
      font-size: 22px;
      font-weight: 700;
      color: var(--md-sys-color-on-surface);
    }
    .brand-subtitle {
      font-size: 13px;
      color: var(--md-sys-color-on-surface-variant);
    }
    .card {
      background-color: var(--md-sys-color-surface-container-low);
      border-radius: 24px;
      padding: 20px;
      border-width: 1px;
      border-color: var(--md-sys-color-outline-variant);
      gap: 14px;
    }
    .heading {
      font-size: 22px;
      font-weight: 700;
      color: var(--md-sys-color-on-surface);
    }
    .subheading {
      font-size: 13px;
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
    .password-row {
      flex-direction: row;
      align-items: center;
      gap: 8px;
    }
    .input-password {
      flex: 1;
    }
    .eye-btn {
      width: 46px;
      height: 46px;
      border-radius: 12px;
      border-width: 1px;
      border-color: var(--md-sys-color-outline-variant);
      background-color: var(--md-sys-color-surface-container-lowest);
      align-items: center;
      justify-content: center;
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
    .register-row {
      flex-direction: row;
      justify-content: center;
      align-items: center;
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
    .server-card {
      background-color: var(--md-sys-color-surface-container-low);
      border-radius: 18px;
      padding: 14px 16px;
      border-width: 1px;
      border-color: var(--md-sys-color-outline-variant);
      gap: 8px;
    }
    .server-header {
      flex-direction: row;
      align-items: center;
      justify-content: space-between;
    }
    .server-title-row {
      flex-direction: row;
      align-items: center;
      gap: 8px;
    }
    .server-title {
      font-size: 13px;
      font-weight: 700;
      color: var(--md-sys-color-on-surface);
    }
    .server-toggle {
      font-size: 12px;
      font-weight: 600;
      color: var(--md-sys-color-primary);
    }
    .server-current {
      font-size: 12px;
      color: var(--md-sys-color-on-surface-variant);
    }
    .server-editor {
      gap: 10px;
      margin-top: 4px;
    }
    .secondary-btn {
      min-height: 42px;
      border-radius: 21px;
      border-width: 1px;
      border-color: var(--md-sys-color-primary);
      background-color: var(--md-sys-color-primary-container);
      align-items: center;
      justify-content: center;
      padding: 10px 16px;
    }
    .secondary-btn-text {
      font-size: 13px;
      font-weight: 700;
      color: var(--md-sys-color-on-primary-container);
    }
  `,
})
export class LoginPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly nativeNav = inject(NativeNavigation, { optional: true });
  private readonly toast = inject(ToastService);
  protected readonly apiConfig = inject(ApiConfigService);

  protected readonly username = signal('');
  protected readonly password = signal('');
  protected readonly usernameTouched = signal(false);
  protected readonly passwordTouched = signal(false);
  protected readonly showPassword = signal(false);
  protected readonly submitting = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly showServerConfig = signal(false);
  protected readonly apiUrlDraft = signal(this.apiConfig.apiUrl());
  protected readonly apiError = signal<string | null>(null);

  protected async saveApiUrl(): Promise<void> {
    this.apiError.set(null);
    try {
      const saved = await this.apiConfig.setApiUrl(this.apiUrlDraft());
      this.apiUrlDraft.set(saved);
      this.showServerConfig.set(false);
      this.toast.show(`Servidor actualizado: ${saved}`, 'success');
    } catch (err) {
      this.apiError.set(err instanceof Error ? err.message : 'URL inválida');
    }
  }

  protected submit(): void {
    this.usernameTouched.set(true);
    this.passwordTouched.set(true);
    const user = this.username().trim();
    const pass = this.password();

    if (!user || !pass || this.submitting()) {
      return;
    }

    this.submitting.set(true);
    this.errorMessage.set(null);

    this.auth.login({ username: user, password: pass }).subscribe({
      next: (res) => {
        this.submitting.set(false);
        this.toast.show(`Bienvenido, ${res.user.username}`, 'success');
        const target = getDefaultRouteForRoles(res.user.roles);
        if (this.nativeNav) {
          void this.nativeNav.reset([target]);
        } else {
          void this.router.navigate([target], { replaceUrl: true });
        }
      },
      error: (err) => {
        this.submitting.set(false);
        this.errorMessage.set(extractApiError(err, 'Usuario o contraseña incorrectos'));
      },
    });
  }
}
