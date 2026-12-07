import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { M3Paginator } from './m3-paginator';

@Component({
  selector: 'app-paginator-host',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [M3Paginator],
  template: `
    <app-m3-paginator
      [totalItems]="total()"
      [page]="page()"
      [pageSize]="pageSize()"
      [pageSizeOptions]="[10, 20, 50]"
      itemLabel="registros"
      (pageChange)="page.set($event)"
      (pageSizeChange)="pageSize.set($event); page.set(1)"
    />
  `,
})
class PaginatorHost {
  readonly total = signal(25);
  readonly page = signal(1);
  readonly pageSize = signal(10);
}

describe(M3Paginator, () => {
  it('muestra el rango actual, navega entre páginas y cambia el tamaño de página', async () => {
    TestBed.configureTestingModule({
      imports: [PaginatorHost],
    });
    TestBed.createComponent(PaginatorHost);

    await expect.poll(() => document.body.textContent ?? '').toContain('Mostrando 1–10 de 25 registros');

    const nextBtn = document.querySelector('button[aria-label="Página siguiente"]') as HTMLButtonElement;
    nextBtn.click();

    await expect.poll(() => document.body.textContent ?? '').toContain('Mostrando 11–20 de 25 registros');

    const select = document.querySelector('select[aria-label="Elementos por página"]') as HTMLSelectElement;
    select.value = '20';
    select.dispatchEvent(new Event('change'));

    await expect.poll(() => document.body.textContent ?? '').toContain('Mostrando 1–20 de 25 registros');
  });
});
