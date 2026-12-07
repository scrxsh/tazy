import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { LayoutUiService } from '../../../common/layout/services/layout-ui.service';
import { ToastService } from '../../../core/ui/toast.service';

@Component({
  selector: 'app-chatbot-fab',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="fixed right-4 bottom-[calc(5rem+env(safe-area-inset-bottom))] md:right-6 md:bottom-6 z-40 flex flex-col items-end gap-3">
      @if (layoutUi.chatbotOpen()) {
        <aside
          id="tazy-chatbot-panel"
          aria-labelledby="chatbot-panel-title"
          class="w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-3xl border border-outline-variant bg-surface-container-low text-on-surface shadow-xl m3-dialog-enter"
        >
          <header class="flex items-center justify-between gap-2 border-b border-outline-variant bg-primary-container px-4 py-3 text-on-primary-container">
            <div class="flex min-w-0 items-center gap-2.5">
              <span class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-primary text-on-primary">
                <span class="material-icons-outlined text-lg" aria-hidden="true">smart_toy</span>
              </span>
              <div class="min-w-0">
                <div class="flex items-center gap-1.5">
                  <h2 id="chatbot-panel-title" class="truncate text-sm font-bold">Asistente Tazy IA</h2>
                  <span class="rounded-full bg-surface-container-lowest/90 px-2 py-0.5 text-[10px] font-bold text-primary">
                    Próximamente
                  </span>
                </div>
                <p class="truncate text-[11px] opacity-85">Copiloto operativo para tienda textil</p>
              </div>
            </div>
            <button
              type="button"
              (click)="layoutUi.closeChatbot()"
              class="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full hover:bg-on-primary-container/10 cursor-pointer"
              aria-label="Cerrar asistente virtual"
            >
              <span class="material-icons-outlined text-lg" aria-hidden="true">close</span>
            </button>
          </header>

          <div class="space-y-3 p-4 text-xs">
            <div class="rounded-2xl bg-surface-container p-3 leading-relaxed text-on-surface-variant">
              Muy pronto podrás consultar existencias por talla, pedir resúmenes BI de ventas y resolver dudas del POS en lenguaje natural.
            </div>

            <div class="space-y-1.5">
              <p class="text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">
                Consultas sugeridas (próximamente)
              </p>
              <div class="flex flex-wrap gap-1.5">
                @for (prompt of samplePrompts; track prompt) {
                  <button
                    type="button"
                    (click)="notifyUpcoming()"
                    class="rounded-full border border-outline-variant bg-surface-container-lowest px-3 py-1.5 text-left text-[11px] font-medium text-on-surface hover:bg-surface-container-high cursor-pointer"
                  >
                    {{ prompt }}
                  </button>
                }
              </div>
            </div>
          </div>

          <footer class="border-t border-outline-variant bg-surface-container p-3">
            <div class="flex items-center gap-2">
              <label for="chatbot-future-input" class="sr-only">Mensaje al asistente virtual</label>
              <input
                id="chatbot-future-input"
                type="text"
                disabled
                placeholder="Escribe tu consulta… (próximamente)"
                class="min-h-10 flex-1 rounded-full border border-outline-variant bg-surface-container-lowest px-3.5 text-xs text-on-surface-variant opacity-70"
              />
              <button
                type="button"
                disabled
                aria-label="Enviar mensaje (disponible próximamente)"
                class="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-on-primary opacity-50"
              >
                <span class="material-icons-outlined text-lg" aria-hidden="true">send</span>
              </button>
            </div>
          </footer>
        </aside>
      }

      <button
        type="button"
        (click)="layoutUi.toggleChatbot()"
        [attr.aria-expanded]="layoutUi.chatbotOpen()"
        aria-controls="tazy-chatbot-panel"
        aria-label="Abrir asistente virtual Tazy IA"
        title="Asistente Tazy IA (próximamente)"
        class="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-on-primary shadow-lg hover:opacity-95 transition-transform active:scale-95 cursor-pointer"
      >
        <span class="material-icons-outlined text-2xl" aria-hidden="true">
          {{ layoutUi.chatbotOpen() ? 'close' : 'smart_toy' }}
        </span>
      </button>
    </div>
  `,
})
export class ChatbotFab {
  protected readonly layoutUi = inject(LayoutUiService);
  private readonly toast = inject(ToastService);

  protected readonly samplePrompts = [
    '¿Qué prendas están agotadas?',
    'Resumen de ticket promedio',
    '¿Cómo anular una factura?',
  ];

  protected notifyUpcoming(): void {
    this.toast.show('El asistente virtual Tazy IA estará disponible próximamente.', 'info');
  }
}
