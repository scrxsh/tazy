import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

export type PageToken = number | 'ellipsis-left' | 'ellipsis-right';

@Component({
  selector: 'app-m3-paginator',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './m3-paginator.html',
})
export class M3Paginator {
  readonly totalItems = input.required<number>();
  readonly page = input.required<number>();
  readonly pageSize = input.required<number>();
  readonly pageSizeOptions = input<readonly number[]>([10, 20, 50]);
  readonly itemLabel = input<string>('registros');
  readonly compact = input<boolean>(false);

  readonly pageChange = output<number>();
  readonly pageSizeChange = output<number>();

  protected readonly totalPages = computed(() =>
    Math.max(1, Math.ceil(this.totalItems() / Math.max(1, this.pageSize())))
  );

  protected readonly safePage = computed(() =>
    Math.min(Math.max(1, this.page()), this.totalPages())
  );

  protected readonly rangeStart = computed(() => {
    if (this.totalItems() === 0) return 0;
    return (this.safePage() - 1) * this.pageSize() + 1;
  });

  protected readonly rangeEnd = computed(() =>
    Math.min(this.safePage() * this.pageSize(), this.totalItems())
  );

  protected readonly pageTokens = computed<PageToken[]>(() => {
    const total = this.totalPages();
    const current = this.safePage();
    if (total <= 5) {
      return Array.from({ length: total }, (_, idx) => idx + 1);
    }

    const tokens: PageToken[] = [1];
    const start = Math.max(2, current - 1);
    const end = Math.min(total - 1, current + 1);

    if (start > 2) {
      tokens.push('ellipsis-left');
    }
    for (let p = start; p <= end; p++) {
      tokens.push(p);
    }
    if (end < total - 1) {
      tokens.push('ellipsis-right');
    }
    tokens.push(total);
    return tokens;
  });

  protected goToPage(target: number): void {
    const clamped = Math.min(Math.max(1, target), this.totalPages());
    if (clamped !== this.page()) {
      this.pageChange.emit(clamped);
    }
  }

  protected onSizeChange(event: Event): void {
    const select = event.target as HTMLSelectElement;
    const nextSize = Number(select.value);
    if (Number.isFinite(nextSize) && nextSize > 0) {
      this.pageSizeChange.emit(nextSize);
    }
  }
}
