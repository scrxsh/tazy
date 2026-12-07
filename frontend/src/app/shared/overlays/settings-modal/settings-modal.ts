import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import {
  COLOR_THEME_PRESETS,
  COLOR_VISION_OPTIONS,
  FontScalePx,
  InterfaceDensity,
  LightingMode,
} from '../../../core/theme/appearance.models';
import { ThemeService } from '../../../core/theme/theme.service';
import { ToastService } from '../../../core/ui/toast.service';
import { LayoutUiService } from '../../../common/layout/services/layout-ui.service';

type SettingsTab = 'themes' | 'interface' | 'accessibility';

interface LightingOption {
  id: LightingMode;
  label: string;
  icon: string;
}

@Component({
  selector: 'app-settings-modal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [],
  templateUrl: './settings-modal.html',
})
export class SettingsModal {
  protected readonly theme = inject(ThemeService);
  protected readonly layoutUi = inject(LayoutUiService);
  private readonly toast = inject(ToastService, { optional: true });

  protected readonly activeTab = signal<SettingsTab>('themes');
  protected readonly presets = COLOR_THEME_PRESETS;
  protected readonly colorVisionOptions = COLOR_VISION_OPTIONS;

  protected readonly lightingOptions: readonly LightingOption[] = [
    { id: 'light', label: 'Claro', icon: 'light_mode' },
    { id: 'dark', label: 'Oscuro', icon: 'dark_mode' },
    { id: 'system', label: 'Sistema', icon: 'brightness_auto' },
    { id: 'high-contrast', label: 'Alto contraste', icon: 'contrast' },
  ];

  protected readonly densityOptions: readonly { id: InterfaceDensity; label: string; hint: string }[] = [
    { id: 'compact', label: 'Compacta', hint: 'Mayor densidad de filas y tarjetas' },
    { id: 'comfortable', label: 'Cómoda', hint: 'Balance predeterminado Material 3' },
    { id: 'spacious', label: 'Amplia', hint: 'Más aire y lectura descansada' },
  ];

  protected readonly fontScales: readonly { size: FontScalePx; label: string }[] = [
    { size: 14, label: '14 px · Compacto' },
    { size: 16, label: '16 px · Estándar' },
    { size: 18, label: '18 px · Grande' },
  ];

  protected close(): void {
    this.layoutUi.closeOverlay();
  }

  protected saveChanges(): void {
    this.theme.save();
    this.toast?.show('Preferencias de apariencia guardadas', 'success');
  }

  protected resetChanges(): void {
    this.theme.resetAll();
    this.toast?.show('Apariencia restablecida a valores por defecto', 'info');
  }
}
