import { HttpErrorResponse } from '@angular/common/http';

export function extractApiError(
  error: unknown,
  fallback = 'Ocurrió un error al procesar la solicitud'
): string {
  if (error instanceof HttpErrorResponse) {
    const body = error.error as
      | { detail?: string; message?: string; errors?: Record<string, string> }
      | string
      | null;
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
      return 'No se pudo conectar con el servidor API. Verifica la IP y que el backend esté encendido.';
    }
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
}

export function formatCop(value: number | null | undefined): string {
  const num = Number(value ?? 0);
  const safe = Number.isFinite(num) ? num : 0;
  try {
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP',
      maximumFractionDigits: 0,
    }).format(safe);
  } catch {
    return `$ ${Math.round(safe).toLocaleString()}`;
  }
}

export function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  try {
    return d.toLocaleDateString('es-CO', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return d.toISOString().slice(0, 16).replace('T', ' ');
  }
}
