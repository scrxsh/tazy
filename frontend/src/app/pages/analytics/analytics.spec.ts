import { TestBed } from '@angular/core/testing';
import { Analytics } from './analytics';
import { provideAllTazyFakes } from '../../testing/repositories.fake';

describe(Analytics, () => {
  it('mantiene los filtros ocultos por defecto y los despliega al pulsar Filtros', async () => {
    TestBed.configureTestingModule({
      imports: [Analytics],
      providers: [...provideAllTazyFakes()],
    });

    TestBed.createComponent(Analytics);

    await expect.poll(() => document.querySelector('h1')?.textContent ?? '').toContain('Analítica');
    expect(document.querySelector('#analytics-filtros-panel')).toBeNull();

    const filterBtn = Array.from(document.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Filtros')
    ) as HTMLButtonElement;
    filterBtn.click();

    await expect.poll(() => document.querySelector('#analytics-filtros-panel')).not.toBeNull();
    expect(document.body.textContent ?? '').toContain('Módulos predictivos en desarrollo');
    expect(document.body.textContent ?? '').toContain('Próximamente');
  });

  it('consulta la prediccion ML y simula la curva de elasticidad de 5 precios', async () => {
    TestBed.configureTestingModule({
      imports: [Analytics],
      providers: [...provideAllTazyFakes()],
    });

    TestBed.createComponent(Analytics);

    const findButton = (label: string) =>
      Array.from(document.querySelectorAll('button')).find((b) =>
        b.textContent?.includes(label)
      );

    await expect.poll(() => findButton('Predecir')).toBeDefined();
    findButton('Predecir')!.click();

    await expect.poll(() => document.body.textContent ?? '').toContain('4.25');

    findButton('Simular curva (5 precios)')!.click();
    await expect.poll(() => document.querySelectorAll('canvas').length).toBeGreaterThanOrEqual(1);
  });
});
