import { TestBed } from '@angular/core/testing';
import { Analytics } from './analytics';
import { provideAllTazyFakes } from '../../testing/repositories.fake';

describe(Analytics, () => {
  it('consulta la prediccion del modelo ML y muestra unidades estimadas', async () => {
    TestBed.configureTestingModule({
      imports: [Analytics],
      providers: [...provideAllTazyFakes()],
    });

    TestBed.createComponent(Analytics);

    const findPredictButton = () =>
      Array.from(document.querySelectorAll('button')).find((b) =>
        b.textContent?.includes('Predecir')
      );

    await expect.poll(() => findPredictButton()).toBeDefined();
    findPredictButton()!.click();

    await expect.poll(() => document.body.textContent ?? '').toContain('4.25');
  });
});
