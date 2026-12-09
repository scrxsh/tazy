import { Injectable, signal } from '@angular/core';
import AsyncStorage from '@react-native-async-storage/async-storage';

const API_URL_STORAGE_KEY = 'tazy.api_url';
const FALLBACK_API_URL = 'http://192.168.1.100:8080';

function readEnvApiUrl(): string {
  const raw =
    typeof process !== 'undefined' ? process.env.EXPO_PUBLIC_API_URL : undefined;
  return normalizeUrl(raw) || FALLBACK_API_URL;
}

function normalizeUrl(raw: string | null | undefined): string {
  if (!raw) return '';
  return raw.trim().replace(/\/+$/, '');
}

@Injectable({ providedIn: 'root' })
export class ApiConfigService {
  readonly defaultApiUrl = readEnvApiUrl();

  private readonly _apiUrl = signal<string>(this.defaultApiUrl);
  private readonly _loaded = signal(false);
  private initPromise: Promise<void> | null = null;

  readonly apiUrl = this._apiUrl.asReadonly();
  readonly loaded = this._loaded.asReadonly();

  init(): Promise<void> {
    if (!this.initPromise) {
      this.initPromise = this.loadFromStorage();
    }
    return this.initPromise;
  }

  private async loadFromStorage(): Promise<void> {
    try {
      const saved = await AsyncStorage.getItem(API_URL_STORAGE_KEY);
      const normalized = normalizeUrl(saved);
      if (normalized && /^https?:\/\//i.test(normalized)) {
        this._apiUrl.set(normalized);
      }
    } catch {
      // Ignorar si AsyncStorage no está disponible (ej. pruebas en Node)
    } finally {
      this._loaded.set(true);
    }
  }

  async setApiUrl(raw: string): Promise<string> {
    const normalized = normalizeUrl(raw);
    if (!/^https?:\/\/.+/i.test(normalized)) {
      throw new Error('La URL debe comenzar con http:// o https:// (ej. http://192.168.1.15:8080)');
    }
    this._apiUrl.set(normalized);
    try {
      await AsyncStorage.setItem(API_URL_STORAGE_KEY, normalized);
    } catch {
      // Ignorar en entornos sin almacenamiento nativo
    }
    return normalized;
  }

  async resetApiUrl(): Promise<string> {
    this._apiUrl.set(this.defaultApiUrl);
    try {
      await AsyncStorage.removeItem(API_URL_STORAGE_KEY);
    } catch {
      // Ignorar en entornos sin almacenamiento nativo
    }
    return this.defaultApiUrl;
  }

  resolveImageUrl(url: string | null | undefined): string | null {
    if (!url) return null;
    const trimmed = url.trim();
    if (!trimmed) return null;

    const base = this._apiUrl();
    if (trimmed.startsWith('/')) {
      return `${base}${trimmed}`;
    }

    const localhostMatch = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/.*)?$/i.exec(trimmed);
    if (localhostMatch) {
      const path = localhostMatch[3] ?? '';
      return `${base}${path}`;
    }

    return trimmed;
  }
}
