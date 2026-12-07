import { TestBed } from '@angular/core/testing';
import { ThemeService } from './theme.service';

describe(ThemeService, () => {
  it('aplica modos de iluminación, paletas M3, densidad, escala tipográfica y restablecimiento', async () => {
    const service = setupThemeService();

    service.setLightingMode('dark');
    service.setPalette('emerald');
    service.setDensity('compact');
    service.setFontScale(18);
    service.setColorVision('deuteranopia');
    service.setReducedMotion(true);

    await expect.poll(() => document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(document.documentElement.getAttribute('data-palette')).toBe('emerald');
    expect(document.documentElement.getAttribute('data-density')).toBe('compact');
    expect(document.documentElement.style.fontSize).toBe('18px');
    expect(document.documentElement.getAttribute('data-color-vision')).toBe('deuteranopia');
    expect(document.documentElement.getAttribute('data-reduced-motion')).toBe('true');

    service.setLightingMode('high-contrast');
    await expect
      .poll(() => document.documentElement.getAttribute('data-theme'))
      .toBe('high-contrast');
    expect(service.dark()).toBe(true);

    service.resetAll();
    await expect.poll(() => document.documentElement.getAttribute('data-palette')).toBe('indigo');
    expect(document.documentElement.getAttribute('data-density')).toBe('comfortable');
    expect(document.documentElement.style.fontSize).toBe('');
    expect(document.documentElement.getAttribute('data-reduced-motion')).toBeNull();
  });
});

function setupThemeService(): ThemeService {
  localStorage.clear();
  const root = document.documentElement;
  root.removeAttribute('data-theme');
  root.removeAttribute('data-palette');
  root.removeAttribute('data-density');
  root.removeAttribute('data-color-vision');
  root.removeAttribute('data-reduced-motion');
  root.style.fontSize = '';

  TestBed.configureTestingModule({});
  return TestBed.inject(ThemeService);
}
