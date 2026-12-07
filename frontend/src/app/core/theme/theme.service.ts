import { DestroyRef, Injectable, PLATFORM_ID, computed, effect, inject, signal } from '@angular/core';
import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import {
  AppearancePreferences,
  ColorThemeId,
  ColorVisionMode,
  DEFAULT_APPEARANCE_PREFERENCES,
  FontScalePx,
  InterfaceDensity,
  LightingMode,
} from './appearance.models';

const APPEARANCE_STORAGE_KEY = 'tazy.appearance.v2';
const LEGACY_THEME_KEY = 'tazy.theme';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);

  private readonly _systemPrefersDark = signal<boolean>(false);

  readonly lightingMode = signal<LightingMode>(DEFAULT_APPEARANCE_PREFERENCES.lightingMode);
  readonly palette = signal<ColorThemeId>(DEFAULT_APPEARANCE_PREFERENCES.palette);
  readonly density = signal<InterfaceDensity>(DEFAULT_APPEARANCE_PREFERENCES.density);
  readonly fontScale = signal<FontScalePx>(DEFAULT_APPEARANCE_PREFERENCES.fontScale);
  readonly colorVision = signal<ColorVisionMode>(DEFAULT_APPEARANCE_PREFERENCES.colorVision);
  readonly reducedMotion = signal<boolean>(DEFAULT_APPEARANCE_PREFERENCES.reducedMotion);
  readonly savedFeedback = signal<boolean>(false);

  readonly resolvedTheme = computed<'light' | 'dark' | 'high-contrast'>(() => {
    const mode = this.lightingMode();
    if (mode === 'system') {
      return this._systemPrefersDark() ? 'dark' : 'light';
    }
    return mode;
  });

  /** Compatibilidad directa con consumidores que leen si el tema activo es oscuro. */
  readonly dark = computed<boolean>(() => {
    const theme = this.resolvedTheme();
    return theme === 'dark' || theme === 'high-contrast';
  });

  constructor() {
    if (isPlatformBrowser(this.platformId)) {
      this.setupSystemColorSchemeListener();
      this.hydrateFromStorage();
    }

    effect(() => {
      const theme = this.resolvedTheme();
      const palette = this.palette();
      const density = this.density();
      const fontScale = this.fontScale();
      const colorVision = this.colorVision();
      const reducedMotion = this.reducedMotion();

      if (!isPlatformBrowser(this.platformId)) {
        return;
      }

      const root = this.document.documentElement;
      root.setAttribute('data-theme', theme);
      root.setAttribute('data-palette', palette);
      root.setAttribute('data-density', density);
      root.setAttribute('data-color-vision', colorVision);
      if (reducedMotion) {
        root.setAttribute('data-reduced-motion', 'true');
      } else {
        root.removeAttribute('data-reduced-motion');
      }
      root.style.fontSize = fontScale === 16 ? '' : `${fontScale}px`;
    });
  }

  toggle(): void {
    const next: LightingMode = this.resolvedTheme() === 'light' ? 'dark' : 'light';
    this.setLightingMode(next);
  }

  setLightingMode(mode: LightingMode): void {
    this.lightingMode.set(mode);
    this.savedFeedback.set(false);
    this.persist();
  }

  setPalette(palette: ColorThemeId): void {
    this.palette.set(palette);
    this.savedFeedback.set(false);
    this.persist();
  }

  setDensity(density: InterfaceDensity): void {
    this.density.set(density);
    this.savedFeedback.set(false);
    this.persist();
  }

  setFontScale(fontScale: FontScalePx): void {
    this.fontScale.set(fontScale);
    this.savedFeedback.set(false);
    this.persist();
  }

  setColorVision(colorVision: ColorVisionMode): void {
    this.colorVision.set(colorVision);
    this.savedFeedback.set(false);
    this.persist();
  }

  setReducedMotion(reducedMotion: boolean): void {
    this.reducedMotion.set(reducedMotion);
    this.savedFeedback.set(false);
    this.persist();
  }

  save(): void {
    this.persist();
    this.savedFeedback.set(true);
  }

  resetAll(): void {
    this.lightingMode.set(DEFAULT_APPEARANCE_PREFERENCES.lightingMode);
    this.palette.set(DEFAULT_APPEARANCE_PREFERENCES.palette);
    this.density.set(DEFAULT_APPEARANCE_PREFERENCES.density);
    this.fontScale.set(DEFAULT_APPEARANCE_PREFERENCES.fontScale);
    this.colorVision.set(DEFAULT_APPEARANCE_PREFERENCES.colorVision);
    this.reducedMotion.set(DEFAULT_APPEARANCE_PREFERENCES.reducedMotion);
    this.savedFeedback.set(false);

    if (isPlatformBrowser(this.platformId)) {
      try {
        localStorage.removeItem(APPEARANCE_STORAGE_KEY);
        localStorage.removeItem(LEGACY_THEME_KEY);
      } catch {
        // Ignorar errores de almacenamiento en entornos restringidos.
      }
    }
  }

  private setupSystemColorSchemeListener(): void {
    const mql = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!mql) {
      return;
    }
    this._systemPrefersDark.set(mql.matches);
    const handler = (event: MediaQueryListEvent) => {
      this._systemPrefersDark.set(event.matches);
    };
    mql.addEventListener('change', handler);
    this.destroyRef.onDestroy(() => mql.removeEventListener('change', handler));
  }

  private hydrateFromStorage(): void {
    try {
      const raw = localStorage.getItem(APPEARANCE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<AppearancePreferences>;
        if (
          parsed.lightingMode === 'light' ||
          parsed.lightingMode === 'dark' ||
          parsed.lightingMode === 'system' ||
          parsed.lightingMode === 'high-contrast'
        ) {
          this.lightingMode.set(parsed.lightingMode);
        }
        if (
          parsed.palette === 'indigo' ||
          parsed.palette === 'emerald' ||
          parsed.palette === 'terracotta' ||
          parsed.palette === 'ocean' ||
          parsed.palette === 'plum'
        ) {
          this.palette.set(parsed.palette);
        }
        if (
          parsed.density === 'compact' ||
          parsed.density === 'comfortable' ||
          parsed.density === 'spacious'
        ) {
          this.density.set(parsed.density);
        }
        if (parsed.fontScale === 14 || parsed.fontScale === 16 || parsed.fontScale === 18) {
          this.fontScale.set(parsed.fontScale);
        }
        if (
          parsed.colorVision === 'normal' ||
          parsed.colorVision === 'protanopia' ||
          parsed.colorVision === 'deuteranopia' ||
          parsed.colorVision === 'tritanopia' ||
          parsed.colorVision === 'achromatopsia'
        ) {
          this.colorVision.set(parsed.colorVision);
        }
        if (typeof parsed.reducedMotion === 'boolean') {
          this.reducedMotion.set(parsed.reducedMotion);
        }
        return;
      }

      const legacy = localStorage.getItem(LEGACY_THEME_KEY);
      if (legacy === 'dark' || legacy === 'light') {
        this.lightingMode.set(legacy);
      }
    } catch {
      // Usar valores por defecto ante almacenamiento inválido.
    }
  }

  private persist(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }
    const payload: AppearancePreferences = {
      lightingMode: this.lightingMode(),
      palette: this.palette(),
      density: this.density(),
      fontScale: this.fontScale(),
      colorVision: this.colorVision(),
      reducedMotion: this.reducedMotion(),
    };
    try {
      localStorage.setItem(APPEARANCE_STORAGE_KEY, JSON.stringify(payload));
      localStorage.setItem(LEGACY_THEME_KEY, this.resolvedTheme() === 'light' ? 'light' : 'dark');
    } catch {
      // Ignorar errores de cuota de almacenamiento.
    }
  }
}
