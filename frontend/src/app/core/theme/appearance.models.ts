export type LightingMode = 'light' | 'dark' | 'system' | 'high-contrast';

export type ColorThemeId = 'indigo' | 'emerald' | 'terracotta' | 'ocean' | 'plum';

export type InterfaceDensity = 'compact' | 'comfortable' | 'spacious';

export type FontScalePx = 14 | 16 | 18;

export type ColorVisionMode =
  | 'normal'
  | 'protanopia'
  | 'deuteranopia'
  | 'tritanopia'
  | 'achromatopsia';

export interface AppearancePreferences {
  lightingMode: LightingMode;
  palette: ColorThemeId;
  density: InterfaceDensity;
  fontScale: FontScalePx;
  colorVision: ColorVisionMode;
  reducedMotion: boolean;
}

export interface ColorThemePreset {
  id: ColorThemeId;
  name: string;
  description: string;
  swatches: readonly [string, string, string];
}

export interface ColorVisionOption {
  id: ColorVisionMode;
  label: string;
  description: string;
}

export const DEFAULT_APPEARANCE_PREFERENCES: AppearancePreferences = {
  lightingMode: 'system',
  palette: 'indigo',
  density: 'comfortable',
  fontScale: 16,
  colorVision: 'normal',
  reducedMotion: false,
};

export const COLOR_THEME_PRESETS: readonly ColorThemePreset[] = [
  {
    id: 'indigo',
    name: 'Índigo Textil',
    description: 'Paleta oficial Tazy-SM de alto contraste operativo.',
    swatches: ['#2653b5', '#565e71', '#705574'],
  },
  {
    id: 'emerald',
    name: 'Esmeralda Taller',
    description: 'Tonos verdes botánicos pensados para jornadas largas.',
    swatches: ['#0d6b47', '#4d6357', '#3d6373'],
  },
  {
    id: 'terracotta',
    name: 'Terracota Artesanal',
    description: 'Cálida inspiración textil con acentos tierra.',
    swatches: ['#9c4128', '#77574d', '#6c5d2f'],
  },
  {
    id: 'ocean',
    name: 'Zafiro Pacífico',
    description: 'Azul profundo sereno orientado a analítica y POS.',
    swatches: ['#006494', '#50606e', '#65587b'],
  },
  {
    id: 'plum',
    name: 'Púrpura Creativo',
    description: 'Estética expresiva Material 3 para catálogo de moda.',
    swatches: ['#744586', '#675a6e', '#805158'],
  },
];

export const COLOR_VISION_OPTIONS: readonly ColorVisionOption[] = [
  { id: 'normal', label: 'Estándar', description: 'Colores originales de la paleta M3.' },
  {
    id: 'protanopia',
    label: 'Protanopía',
    description: 'Sustituye rojos críticos por azules y ámbar de alto contraste.',
  },
  {
    id: 'deuteranopia',
    label: 'Deuteranopía',
    description: 'Distingue alertas de éxito y error en ejes azul-naranja.',
  },
  {
    id: 'tritanopia',
    label: 'Tritanopía',
    description: 'Refuerza diferenciación entre estados cálidos y cian.',
  },
  {
    id: 'achromatopsia',
    label: 'Monocromático',
    description: 'Escala tonal neutra enfocada en luminancia y bordes.',
  },
];
