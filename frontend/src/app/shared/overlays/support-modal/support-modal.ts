import { ChangeDetectionStrategy, Component, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from '../../../core/auth/auth.service';
import { NotificationsService } from '../../../core/notifications/notifications.service';
import { ThemeService } from '../../../core/theme/theme.service';
import { ToastService } from '../../../core/ui/toast.service';
import { LayoutUiService } from '../../../common/layout/services/layout-ui.service';
import { environment } from '../../../../environments/environment';

type SupportTab = 'faq' | 'ticket' | 'diagnostic' | 'contact';
type TicketPriority = 'Baja' | 'Media' | 'Alta';

export interface SupportFaqItem {
  id: string;
  question: string;
  answer: string;
  category: string;
}

export interface SupportTicketRecord {
  code: string;
  category: string;
  priority: TicketPriority;
  subject: string;
  detail: string;
  createdAt: string;
  status: 'Abierta' | 'En revisión';
}

const SUPPORT_TICKETS_KEY = 'tazy.support.tickets.v1';

const SUPPORT_FAQS: readonly SupportFaqItem[] = [
  {
    id: 'faq-pos',
    category: 'Ventas POS',
    question: '¿Cómo genero la factura electrónica en PDF después de registrar una venta?',
    answer:
      'Una vez completada la venta en Ventas y POS o desde el Dashboard/Reportes, presiona el icono PDF de la fila correspondiente. El backend genera el comprobante con JasperReports sin alterar el cálculo de IVA ni el inventario.',
  },
  {
    id: 'faq-stock',
    category: 'Inventario',
    question: '¿Cuándo aparece una prenda en el centro de notificaciones de stock crítico?',
    answer:
      'Cuando el stock disponible es igual o inferior al stock mínimo configurado en Productos. Si llega a 0 unidades, la alerta sube automáticamente a severidad Crítica.',
  },
  {
    id: 'faq-roles',
    category: 'Seguridad JWT',
    question: '¿Por qué un usuario con rol ALMACEN no visualiza Ventas ni Reportes?',
    answer:
      'La navegación lateral, el menú móvil y las rutas protegidas filtran módulos según el rol asignado en el token JWT (ADMIN, VENDEDOR o ALMACEN). Un administrador puede actualizar roles desde Personas.',
  },
  {
    id: 'faq-images',
    category: 'Catálogo',
    question: '¿Es obligatorio subir una imagen al crear una prenda nueva?',
    answer:
      'No. Puedes registrar prendas con o sin imagen. Si adjuntas una imagen (PNG, JPG o WebP de hasta 5 MB), se almacena en el servidor; de lo contrario, el listado muestra un icono Material estándar.',
  },
  {
    id: 'faq-ml',
    category: 'Analítica ML',
    question: '¿Qué hace la vista Analítica ML respecto al modelo DL4J?',
    answer:
      'Permite entrenar la red neuronal de demanda y consultar la predicción de unidades o valor estimado para un precio unitario sin modificar los hiperparámetros base del modelo.',
  },
  {
    id: 'faq-themes',
    category: 'Apariencia',
    question: '¿Cómo personalizo los temas Material 3, el alto contraste o el tamaño de fuente?',
    answer:
      'Abre Configuración desde el pie de la barra lateral, desde Más en móvil o desde tu perfil. Puedes elegir entre 5 paletas M3, modo oscuro, alto contraste, densidad y escala de lectura.',
  },
];

@Component({
  selector: 'app-support-modal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule],
  templateUrl: './support-modal.html',
})
export class SupportModal {
  private readonly fb = inject(FormBuilder);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly toast = inject(ToastService, { optional: true });
  protected readonly auth = inject(AuthService);
  protected readonly theme = inject(ThemeService);
  protected readonly notifications = inject(NotificationsService);
  protected readonly layoutUi = inject(LayoutUiService);

  protected readonly activeTab = signal<SupportTab>('faq');
  protected readonly faqQuery = signal<string>('');
  protected readonly expandedFaqId = signal<string | null>('faq-pos');
  protected readonly tickets = signal<readonly SupportTicketRecord[]>(this.readTickets());
  protected readonly apiUrl = environment.apiUrl;

  protected readonly filteredFaqs = computed(() => {
    const q = this.faqQuery().trim().toLowerCase();
    if (!q) {
      return SUPPORT_FAQS;
    }
    return SUPPORT_FAQS.filter(
      (faq) =>
        faq.question.toLowerCase().includes(q) ||
        faq.answer.toLowerCase().includes(q) ||
        faq.category.toLowerCase().includes(q)
    );
  });

  protected readonly ticketForm = this.fb.nonNullable.group({
    category: ['Ventas y POS', [Validators.required]],
    priority: ['Media' as TicketPriority, [Validators.required]],
    subject: ['', [Validators.required, Validators.minLength(4), Validators.maxLength(90)]],
    detail: ['', [Validators.required, Validators.minLength(10), Validators.maxLength(500)]],
  });

  protected close(): void {
    this.layoutUi.closeOverlay();
  }

  protected toggleFaq(id: string): void {
    this.expandedFaqId.update((curr) => (curr === id ? null : id));
  }

  protected setPriority(priority: TicketPriority): void {
    this.ticketForm.controls.priority.setValue(priority);
  }

  protected submitTicket(): void {
    if (this.ticketForm.invalid) {
      this.ticketForm.markAllAsTouched();
      return;
    }

    const raw = this.ticketForm.getRawValue();
    const record: SupportTicketRecord = {
      code: `TAZ-${String(Math.floor(1000 + Math.random() * 9000))}`,
      category: raw.category,
      priority: raw.priority,
      subject: raw.subject.trim(),
      detail: raw.detail.trim(),
      createdAt: new Date().toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' }),
      status: 'Abierta',
    };

    const next = [record, ...this.tickets()].slice(0, 10);
    this.tickets.set(next);
    this.saveTickets(next);
    this.ticketForm.reset({
      category: 'Ventas y POS',
      priority: 'Media',
      subject: '',
      detail: '',
    });
    this.toast?.show(`Incidencia registrada con código ${record.code}`, 'success');
  }

  protected removeTicket(code: string): void {
    const next = this.tickets().filter((t) => t.code !== code);
    this.tickets.set(next);
    this.saveTickets(next);
  }

  protected copyDiagnostic(): void {
    const current = this.auth.user();
    const summary = [
      'Tazy-SM — Diagnóstico del sistema',
      `Usuario: ${current?.username ?? 'Invitado'}`,
      `Roles: ${(current?.roles ?? []).join(', ') || 'Ninguno'}`,
      `Tema: ${this.theme.lightingMode()} (resuelto: ${this.theme.resolvedTheme()})`,
      `Paleta M3: ${this.theme.palette()}`,
      `Densidad: ${this.theme.density()} · Fuente: ${this.theme.fontScale()}px`,
      `Daltonismo: ${this.theme.colorVision()} · Reducir animaciones: ${this.theme.reducedMotion()}`,
      `Alertas sin leer: ${this.notifications.unreadCount()}`,
      `API Backend: ${this.apiUrl}`,
    ].join('\n');

    if (isPlatformBrowser(this.platformId) && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(summary).catch(() => undefined);
    }
    this.toast?.show('Diagnóstico copiado al portapapeles', 'success');
  }

  protected copySupportEmail(): void {
    const email = 'soporte@tazy-sm.local';
    if (isPlatformBrowser(this.platformId) && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(email).catch(() => undefined);
    }
    this.toast?.show(`Correo copiado: ${email}`, 'info');
  }

  private readTickets(): SupportTicketRecord[] {
    if (!isPlatformBrowser(this.platformId)) {
      return [];
    }
    try {
      const raw = localStorage.getItem(SUPPORT_TICKETS_KEY);
      if (!raw) {
        return [];
      }
      const parsed: unknown = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as SupportTicketRecord[]) : [];
    } catch {
      return [];
    }
  }

  private saveTickets(list: readonly SupportTicketRecord[]): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }
    try {
      localStorage.setItem(SUPPORT_TICKETS_KEY, JSON.stringify(list));
    } catch {
      // Ignorar errores de almacenamiento.
    }
  }
}
