import { TestBed } from '@angular/core/testing';
import { SettingsModal } from './settings-modal';
import { ThemeService } from '../../../core/theme/theme.service';

describe(SettingsModal, () => {
  it('cambia paleta M3, modo oscuro y tamaño tipográfico desde la interfaz del modal', async () => {
    const { theme } = mountSettingsModal();

    await expect.poll(() => document.body.textContent ?? '').toContain('Esmeralda Taller');

    const emeraldCard = Array.from(document.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Esmeralda Taller')
    ) as HTMLButtonElement;
    emeraldCard.click();

    await expect.poll(() => document.documentElement.getAttribute('data-palette')).toBe('emerald');
    expect(theme.palette()).toBe('emerald');

    const darkBtn = Array.from(document.querySelectorAll('button')).find(
      (b) => b.textContent?.includes('Oscuro')
    ) as HTMLButtonElement;
    darkBtn.click();

    await expect.poll(() => theme.resolvedTheme()).toBe('dark');

    const interfaceTab = Array.from(document.querySelectorAll('[role="tab"]')).find((t) =>
      t.textContent?.includes('Interfaz')
    ) as HTMLButtonElement;
    interfaceTab.click();

    await expect.poll(() => document.body.textContent ?? '').toContain('18 px · Grande');
    const largeFontBtn = Array.from(document.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('18 px · Grande')
    ) as HTMLButtonElement;
    largeFontBtn.click();

    await expect.poll(() => theme.fontScale()).toBe(18);
  });
});

function mountSettingsModal() {
  localStorage.clear();
  document.documentElement.removeAttribute('data-theme');
  document.documentElement.removeAttribute('data-palette');

  TestBed.configureTestingModule({
    imports: [SettingsModal],
  });

  const theme = TestBed.inject(ThemeService);
  TestBed.createComponent(SettingsModal);

  return { theme };
}
