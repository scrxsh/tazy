import { Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { AuthService } from '../auth/auth.service';

export interface UserProfilePrefs {
  displayName: string;
  jobNote: string;
}

const USER_PROFILE_PREFS_PREFIX = 'tazy.user.profile.';

@Injectable({ providedIn: 'root' })
export class UserPreferencesService {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly auth = inject(AuthService, { optional: true });

  private readonly prefsByUser = signal<Record<string, UserProfilePrefs>>({});

  readonly currentPrefs = computed<UserProfilePrefs>(() => {
    const key = this.userKey();
    const map = this.prefsByUser();
    if (key && map[key]) {
      return map[key];
    }
    return this.readFromStorage(key);
  });

  readonly effectiveDisplayName = computed<string>(() => {
    const custom = this.currentPrefs().displayName.trim();
    if (custom) {
      return custom;
    }
    const currentUser = this.auth?.user();
    return currentUser?.username || currentUser?.empleadoNombre?.trim() || 'Usuario Tazy';
  });

  readonly initials = computed<string>(() => {
    const source = this.effectiveDisplayName().trim();
    if (!source) {
      return 'TZ';
    }
    const parts = source.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0].charAt(0)}${parts[1].charAt(0)}`.toUpperCase();
    }
    return source.slice(0, 2).toUpperCase();
  });

  saveProfilePrefs(prefs: UserProfilePrefs): void {
    const key = this.userKey();
    if (!key) {
      return;
    }
    const sanitized: UserProfilePrefs = {
      displayName: prefs.displayName.trim(),
      jobNote: prefs.jobNote.trim(),
    };
    this.prefsByUser.update((map) => ({ ...map, [key]: sanitized }));
    if (isPlatformBrowser(this.platformId)) {
      try {
        localStorage.setItem(`${USER_PROFILE_PREFS_PREFIX}${key}`, JSON.stringify(sanitized));
      } catch {
        // Ignorar errores de cuota de almacenamiento.
      }
    }
  }

  private userKey(): string | null {
    const current = this.auth?.user();
    if (!current) {
      return null;
    }
    return `${current.id}-${current.username}`;
  }

  private readFromStorage(key: string | null): UserProfilePrefs {
    if (!key || !isPlatformBrowser(this.platformId)) {
      return { displayName: '', jobNote: '' };
    }
    try {
      const raw = localStorage.getItem(`${USER_PROFILE_PREFS_PREFIX}${key}`);
      if (!raw) {
        return { displayName: '', jobNote: '' };
      }
      const parsed = JSON.parse(raw) as Partial<UserProfilePrefs>;
      return {
        displayName: typeof parsed.displayName === 'string' ? parsed.displayName : '',
        jobNote: typeof parsed.jobNote === 'string' ? parsed.jobNote : '',
      };
    } catch {
      return { displayName: '', jobNote: '' };
    }
  }
}
