import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from '@ng-native/components';
import { NgIcon } from '@ng-native/icons';
import { NativeHeader, TabSafeAreaView } from '@ng-native/router';
import { AuthService } from '../../core/auth/auth.service';
import { ApiConfigService } from '../../core/config/api-config.service';
import { ProductoRepository } from '../../core/repositories/catalogo.repository';
import { ToastService } from '../../core/ui/toast.service';
import { extractApiError } from '../../core/utils/format.utils';

@Component({
  selector: 'app-cuenta',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ActivityIndicator,
    NativeHeader,
    NgIcon,
    Pressable,
    ScrollView,
    TabSafeAreaView,
    Text,
    TextInput,
    View,
  ],
  template: `
    <native-header [hidden]="true" />
    <tab-safe-area-view class="screen">
      <scroll-view class="scroll" keyboardShouldPersistTaps="handled">
        <view class="container">
          <text class="page-title">Cuenta y Servidor</text>

          @if (auth.user(); as user) {
            <view class="card">
              <view class="user-row">
                <view class="avatar">
                  <ng-icon name="lucideUser" [size]="24" color="#2653b5" />
                </view>
                <view class="user-meta">
                  <text class="user-name">{{ user.username }}</text>
                  <text class="user-email">{{ user.email }}</text>
                </view>
              </view>

              <view class="chips-row">
                @for (role of user.roles; track role) {
                  <view class="role-chip">
                    <text class="role-chip-text">{{ role }}</text>
                  </view>
                }
              </view>

              @if (user.empleadoNombre) {
                <view class="info-line">
                  <text class="info-label">Empleado vinculado</text>
                  <text class="info-value">{{ user.empleadoNombre }}</text>
                </view>
              }
            </view>
          }

          <view class="card">
            <view class="section-header">
              <ng-icon name="lucideServer" [size]="18" color="#2653b5" />
              <text class="section-title">Conexión al Backend API</text>
            </view>
            <text class="hint">
              Usa la IP local de tu PC en la misma red Wi-Fi (ej. http://192.168.1.15:8080).
            </text>

            <text-input
              class="input"
              placeholder="http://192.168.1.100:8080"
              placeholderTextColor="#757780"
              autoCapitalize="none"
              keyboardType="url"
              [autoCorrect]="false"
              [value]="apiUrlInput()"
              (changeText)="apiUrlInput.set($event)"
            />

            <view class="btn-row">
              <pressable accessibilityRole="button" class="primary-btn" (press)="saveUrl()">
                <ng-icon name="lucideCheck" [size]="16" color="#ffffff" />
                <text class="primary-btn-text">Guardar URL</text>
              </pressable>
              <pressable accessibilityRole="button" class="outline-btn" (press)="resetUrl()">
                <text class="outline-btn-text">Restaurar</text>
              </pressable>
            </view>

            <pressable
              accessibilityRole="button"
              class="test-btn"
              [disabled]="testingConnection()"
              (press)="testConnection()"
            >
              @if (testingConnection()) {
                <activity-indicator size="small" color="#2653b5" />
                <text class="test-btn-text">Probando conexión...</text>
              } @else {
                <ng-icon name="lucideRefreshCw" [size]="16" color="#2653b5" />
                <text class="test-btn-text">Probar conexión</text>
              }
            </pressable>

            @if (testStatus(); as status) {
              <view
                class="status-box"
                [class.status-box--ok]="status.ok"
                [class.status-box--err]="!status.ok"
              >
                <text
                  class="status-text"
                  [class.status-text--ok]="status.ok"
                  [class.status-text--err]="!status.ok"
                >
                  {{ status.message }}
                </text>
              </view>
            }
          </view>

          <pressable accessibilityRole="button" class="logout-btn" (press)="logout()">
            <ng-icon name="lucideLogOut" [size]="18" color="#ba1a1a" />
            <text class="logout-text">Cerrar sesión</text>
          </pressable>
        </view>
      </scroll-view>
    </tab-safe-area-view>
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
      padding: 16px 16px 32px 16px;
      gap: 16px;
    }
    .page-title {
      font-size: 24px;
      font-weight: 700;
      color: var(--md-sys-color-on-surface);
    }
    .card {
      background-color: var(--md-sys-color-surface-container-low);
      border-radius: 20px;
      padding: 16px;
      border-width: 1px;
      border-color: var(--md-sys-color-outline-variant);
      gap: 12px;
    }
    .user-row {
      flex-direction: row;
      align-items: center;
      gap: 12px;
    }
    .avatar {
      width: 48px;
      height: 48px;
      border-radius: 24px;
      background-color: var(--md-sys-color-primary-container);
      align-items: center;
      justify-content: center;
    }
    .user-meta {
      flex: 1;
      gap: 2px;
    }
    .user-name {
      font-size: 18px;
      font-weight: 700;
      color: var(--md-sys-color-on-surface);
    }
    .user-email {
      font-size: 13px;
      color: var(--md-sys-color-on-surface-variant);
    }
    .chips-row {
      flex-direction: row;
      flex-wrap: wrap;
      gap: 8px;
    }
    .role-chip {
      padding: 4px 10px;
      border-radius: 999px;
      background-color: var(--md-sys-color-primary-container);
    }
    .role-chip-text {
      font-size: 11px;
      font-weight: 700;
      color: var(--md-sys-color-on-primary-container);
    }
    .info-line {
      flex-direction: row;
      justify-content: space-between;
      padding-top: 8px;
      border-top-width: 1px;
      border-top-color: var(--md-sys-color-outline-variant);
    }
    .info-label {
      font-size: 13px;
      color: var(--md-sys-color-on-surface-variant);
    }
    .info-value {
      font-size: 13px;
      font-weight: 600;
      color: var(--md-sys-color-on-surface);
    }
    .section-header {
      flex-direction: row;
      align-items: center;
      gap: 8px;
    }
    .section-title {
      font-size: 16px;
      font-weight: 700;
      color: var(--md-sys-color-on-surface);
    }
    .hint {
      font-size: 12px;
      color: var(--md-sys-color-on-surface-variant);
    }
    .input {
      min-height: 46px;
      border-radius: 12px;
      border-width: 1px;
      border-color: var(--md-sys-color-outline);
      background-color: var(--md-sys-color-surface-container-lowest);
      padding: 10px 14px;
      font-size: 14px;
      color: var(--md-sys-color-on-surface);
    }
    .btn-row {
      flex-direction: row;
      gap: 10px;
    }
    .primary-btn {
      flex: 1;
      flex-direction: row;
      align-items: center;
      justify-content: center;
      gap: 6px;
      min-height: 44px;
      border-radius: 22px;
      background-color: var(--md-sys-color-primary);
      padding: 10px 14px;
    }
    .primary-btn-text {
      font-size: 13px;
      font-weight: 700;
      color: var(--md-sys-color-on-primary);
    }
    .outline-btn {
      min-height: 44px;
      border-radius: 22px;
      border-width: 1px;
      border-color: var(--md-sys-color-outline);
      padding: 10px 16px;
      align-items: center;
      justify-content: center;
    }
    .outline-btn-text {
      font-size: 13px;
      font-weight: 600;
      color: var(--md-sys-color-on-surface);
    }
    .test-btn {
      flex-direction: row;
      align-items: center;
      justify-content: center;
      gap: 8px;
      min-height: 44px;
      border-radius: 22px;
      background-color: var(--md-sys-color-primary-container);
      padding: 10px 16px;
    }
    .test-btn-text {
      font-size: 13px;
      font-weight: 700;
      color: var(--md-sys-color-on-primary-container);
    }
    .status-box {
      padding: 10px 12px;
      border-radius: 12px;
    }
    .status-box--ok {
      background-color: var(--md-sys-color-success-container);
    }
    .status-box--err {
      background-color: var(--md-sys-color-error-container);
    }
    .status-text {
      font-size: 12px;
      font-weight: 600;
    }
    .status-text--ok {
      color: var(--md-sys-color-on-success-container);
    }
    .status-text--err {
      color: var(--md-sys-color-on-error-container);
    }
    .logout-btn {
      flex-direction: row;
      align-items: center;
      justify-content: center;
      gap: 8px;
      min-height: 48px;
      border-radius: 24px;
      background-color: var(--md-sys-color-error-container);
      padding: 12px 20px;
    }
    .logout-text {
      font-size: 15px;
      font-weight: 700;
      color: var(--md-sys-color-on-error-container);
    }
  `,
})
export class CuentaPage {
  protected readonly auth = inject(AuthService);
  private readonly apiConfig = inject(ApiConfigService);
  private readonly productoRepo = inject(ProductoRepository);
  private readonly toast = inject(ToastService);

  protected readonly apiUrlInput = signal(this.apiConfig.apiUrl());
  protected readonly testingConnection = signal(false);
  protected readonly testStatus = signal<{ ok: boolean; message: string } | null>(null);

  protected async saveUrl(): Promise<void> {
    try {
      const saved = await this.apiConfig.setApiUrl(this.apiUrlInput());
      this.apiUrlInput.set(saved);
      this.testStatus.set(null);
      this.toast.show(`URL guardada: ${saved}`, 'success');
    } catch (err) {
      this.testStatus.set({
        ok: false,
        message: err instanceof Error ? err.message : 'URL inválida',
      });
    }
  }

  protected async resetUrl(): Promise<void> {
    const def = await this.apiConfig.resetApiUrl();
    this.apiUrlInput.set(def);
    this.testStatus.set(null);
    this.toast.show(`URL restaurada a ${def}`, 'info');
  }

  protected testConnection(): void {
    if (this.testingConnection()) return;
    this.testingConnection.set(true);
    this.testStatus.set(null);
    const start = Date.now();

    this.productoRepo.listar().subscribe({
      next: (list) => {
        const ms = Date.now() - start;
        this.testingConnection.set(false);
        this.testStatus.set({
          ok: true,
          message: `Conectado (${ms} ms) · ${list.length} productos disponibles.`,
        });
      },
      error: (err) => {
        this.testingConnection.set(false);
        this.testStatus.set({
          ok: false,
          message: extractApiError(err, 'No se pudo conectar al servidor'),
        });
      },
    });
  }

  protected logout(): void {
    this.auth.logout(true);
  }
}
