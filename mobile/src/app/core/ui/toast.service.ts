import { Injectable, signal } from '@angular/core';

export type ToastType = 'success' | 'error' | 'info';

export interface ToastState {
  message: string;
  type: ToastType;
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  private readonly _current = signal<ToastState | null>(null);
  private timerId: ReturnType<typeof setTimeout> | null = null;

  readonly current = this._current.asReadonly();

  show(message: string, type: ToastType = 'info'): void {
    if (this.timerId) {
      clearTimeout(this.timerId);
    }
    this._current.set({ message, type });
    this.timerId = setTimeout(() => {
      this._current.set(null);
      this.timerId = null;
    }, 3500);
  }

  dismiss(): void {
    if (this.timerId) {
      clearTimeout(this.timerId);
      this.timerId = null;
    }
    this._current.set(null);
  }
}
