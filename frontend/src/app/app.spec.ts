import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { provideAllTazyFakes } from './testing/repositories.fake';

describe(App, () => {
  it('renderiza el contenedor raiz de la aplicacion', async () => {
    TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([]), ...provideAllTazyFakes()],
    });

    TestBed.createComponent(App);

    await expect.poll(() => document.querySelector('router-outlet')).not.toBeNull();
  });
});
