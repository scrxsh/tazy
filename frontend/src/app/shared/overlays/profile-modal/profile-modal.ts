import { ChangeDetectionStrategy, Component, PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { catchError, of, take } from 'rxjs';
import { AuthService } from '../../../core/auth/auth.service';
import { RoleName } from '../../../core/auth/auth.models';
import { ToastService } from '../../../core/ui/toast.service';
import { UserPreferencesService } from '../../../core/user/user-preferences.service';
import { LayoutUiService } from '../../../common/layout/services/layout-ui.service';

type ProfileTab = 'account' | 'session' | 'shortcuts';

const ROLE_DESCRIPTIONS: Record<RoleName, string> = {
  ADMIN: 'Control total de inventario, POS, cuentas, roles, analítica y reportes PDF.',
  VENDEDOR: 'Operación de punto de venta POS, catálogo de productos y consulta de clientes.',
  ALMACEN: 'Gestión de catálogo de prendas, carga de imágenes y directorio de proveedores.',
  CLIENTE: 'Acceso a tienda e-commerce, vista rápida de prendas y bolsa de compras.',
  INVITADO: 'Exploración pública del catálogo de prendas sin necesidad de registro.',
};

@Component({
  selector: 'app-profile-modal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule],
  templateUrl: './profile-modal.html',
})
export class ProfileModal {
  private readonly fb = inject(FormBuilder);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService, { optional: true });
  protected readonly auth = inject(AuthService);
  protected readonly userPrefs = inject(UserPreferencesService);
  protected readonly layoutUi = inject(LayoutUiService);

  protected readonly activeTab = signal<ProfileTab>('account');
  protected readonly syncing = signal<boolean>(false);
  protected readonly roleDescriptions = ROLE_DESCRIPTIONS;

  protected readonly form = this.fb.nonNullable.group({
    displayName: [this.userPrefs.currentPrefs().displayName, [Validators.maxLength(60)]],
    jobNote: [this.userPrefs.currentPrefs().jobNote, [Validators.maxLength(80)]],
  });

  protected close(): void {
    this.layoutUi.closeOverlay();
  }

  protected saveProfile(): void {
    if (this.form.invalid) {
      return;
    }
    this.userPrefs.saveProfilePrefs(this.form.getRawValue());
    this.toast?.show('Perfil de usuario actualizado', 'success');
  }

  protected copyEmail(email: string): void {
    if (isPlatformBrowser(this.platformId) && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(email).catch(() => undefined);
    }
    this.toast?.show(`Correo copiado: ${email}`, 'info');
  }

  protected syncSession(): void {
    this.syncing.set(true);
    this.auth
      .fetchCurrentUser()
      .pipe(
        take(1),
        catchError(() => of(null))
      )
      .subscribe((user) => {
        this.syncing.set(false);
        if (user) {
          this.toast?.show('Sesión sincronizada con el servidor', 'success');
        } else {
          this.toast?.show('Sesión local vigente', 'info');
        }
      });
  }

  protected goToRoute(route: string): void {
    this.layoutUi.closeOverlay();
    void this.router.navigateByUrl(route);
  }

  protected openSettings(): void {
    this.layoutUi.openSettings();
  }

  protected openNotifications(): void {
    this.layoutUi.openNotifications();
  }

  protected openSupport(): void {
    this.layoutUi.openSupport();
  }

  protected logout(): void {
    this.layoutUi.closeAllOverlays();
    this.auth.logout(true);
  }
}
