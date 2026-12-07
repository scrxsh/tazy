import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ToastService } from '../../../core/ui/toast.service';

@Component({
  selector: 'app-snackbar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (toast.current(); as msg) {
      <div
        role="status"
        aria-live="polite"
        class="m3-sheet-enter fixed inset-x-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-50 flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-medium shadow-lg sm:inset-x-auto sm:right-4 sm:max-w-md md:bottom-5"
        [class]="
          msg.tone === 'error'
            ? 'bg-error-container text-on-error-container border border-error/30'
            : msg.tone === 'success'
              ? 'bg-success-container text-on-success-container'
              : 'bg-inverse-surface text-inverse-on-surface'
        "
      >
        <span class="material-icons-outlined text-lg" aria-hidden="true">
          {{ msg.tone === 'error' ? 'error_outline' : msg.tone === 'success' ? 'check_circle' : 'info' }}
        </span>
        <span class="flex-1">{{ msg.text }}</span>
        <button
          type="button"
          (click)="toast.dismiss()"
          class="rounded-full p-1 opacity-80 hover:opacity-100"
          aria-label="Cerrar notificación"
        >
          <span class="material-icons-outlined text-base" aria-hidden="true">close</span>
        </button>
      </div>
    }
  `,
})
export class Snackbar {
  protected readonly toast = inject(ToastService);
}
