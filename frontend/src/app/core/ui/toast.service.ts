import { Injectable, signal } from '@angular/core';

export type ToastTone = 'info' | 'success' | 'error';

export interface ToastMessage {
  id: number;
  text: string;
  tone: ToastTone;
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  private seq = 0;
  readonly current = signal<ToastMessage | null>(null);
  private timerId: ReturnType<typeof setTimeout> | null = null;

  show(text: string, tone: ToastTone = 'info', durationMs = 4000): void {
    if (this.timerId) {
      clearTimeout(this.timerId);
    }
    const id = ++this.seq;
    this.current.set({ id, text, tone });
    this.timerId = setTimeout(() => {
      if (this.current()?.id === id) {
        this.current.set(null);
      }
    }, durationMs);
  }

  dismiss(): void {
    if (this.timerId) {
      clearTimeout(this.timerId);
    }
    this.current.set(null);
  }
}
