import { HttpErrorResponse } from '@angular/common/http';

export function extractApiError(error: unknown, fallback = 'Ocurrió un error al procesar la solicitud'): string {
  if (error instanceof HttpErrorResponse) {
    const body = error.error as { detail?: string; message?: string; errors?: Record<string, string> } | string | null;
    if (body && typeof body === 'object') {
      if (body.errors && Object.keys(body.errors).length > 0) {
        return Object.values(body.errors).join(' · ');
      }
      if (body.detail) return body.detail;
      if (body.message) return body.message;
    }
    if (typeof body === 'string' && body.trim().length > 0 && body.length < 220) {
      return body;
    }
    if (error.status === 0) {
      return 'No se pudo conectar con el servidor API';
    }
  }
  return fallback;
}

export function formatCop(value: number | null | undefined): string {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(value ?? 0);
}
