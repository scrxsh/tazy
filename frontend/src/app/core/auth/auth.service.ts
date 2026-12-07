import { Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, Subject, catchError, finalize, shareReplay, tap, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthResponse, LoginPayload, RegisterPayload, RoleName, UserSummary } from './auth.models';

const ACCESS_TOKEN_KEY = 'tazy.access_token';
const REFRESH_TOKEN_KEY = 'tazy.refresh_token';
const USER_KEY = 'tazy.user';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly baseUrl = `${environment.apiUrl}/api/v1/auth`;

  private readonly _accessToken = signal<string | null>(null);
  private readonly _refreshToken = signal<string | null>(null);
  private readonly _user = signal<UserSummary | null>(null);
  private refreshInFlight$: Observable<AuthResponse> | null = null;

  readonly user = this._user.asReadonly();
  readonly accessToken = this._accessToken.asReadonly();
  readonly isAuthenticated = computed(() => Boolean(this._accessToken() && this._user()));
  readonly roles = computed<RoleName[]>(() => this._user()?.roles ?? []);

  constructor() {
    this.restoreFromStorage();
  }

  hasAnyRole(allowed: readonly RoleName[]): boolean {
    if (allowed.length === 0) return true;
    const current = this.roles();
    return allowed.some((r) => current.includes(r));
  }

  login(payload: LoginPayload): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${this.baseUrl}/login`, payload)
      .pipe(tap((res) => this.persistSession(res)));
  }

  register(payload: RegisterPayload): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${this.baseUrl}/register`, payload)
      .pipe(tap((res) => this.persistSession(res)));
  }

  refreshSession(): Observable<AuthResponse> {
    const refreshToken = this._refreshToken();
    if (!refreshToken) {
      return throwError(() => new Error('No refresh token available'));
    }
    if (!this.refreshInFlight$) {
      this.refreshInFlight$ = this.http
        .post<AuthResponse>(`${this.baseUrl}/refresh`, { refreshToken })
        .pipe(
          tap((res) => this.persistSession(res)),
          catchError((err) => {
            this.clearSession();
            return throwError(() => err);
          }),
          finalize(() => {
            this.refreshInFlight$ = null;
          }),
          shareReplay(1)
        );
    }
    return this.refreshInFlight$;
  }

  fetchCurrentUser(): Observable<UserSummary> {
    return this.http.get<UserSummary>(`${this.baseUrl}/me`).pipe(
      tap((user) => {
        this._user.set(user);
        if (isPlatformBrowser(this.platformId)) {
          localStorage.setItem(USER_KEY, JSON.stringify(user));
        }
      })
    );
  }

  logout(redirectToLogin = true): void {
    const refreshToken = this._refreshToken();
    this.clearSession();
    if (refreshToken) {
      this.http.post<void>(`${this.baseUrl}/logout`, { refreshToken }).subscribe({
        error: () => undefined,
      });
    }
    if (redirectToLogin) {
      void this.router.navigate(['/login']);
    }
  }

  clearSession(): void {
    this._accessToken.set(null);
    this._refreshToken.set(null);
    this._user.set(null);
    if (isPlatformBrowser(this.platformId)) {
      localStorage.removeItem(ACCESS_TOKEN_KEY);
      localStorage.removeItem(REFRESH_TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
    }
  }

  private persistSession(res: AuthResponse): void {
    this._accessToken.set(res.accessToken);
    this._refreshToken.set(res.refreshToken);
    this._user.set(res.user);
    if (isPlatformBrowser(this.platformId)) {
      localStorage.setItem(ACCESS_TOKEN_KEY, res.accessToken);
      localStorage.setItem(REFRESH_TOKEN_KEY, res.refreshToken);
      localStorage.setItem(USER_KEY, JSON.stringify(res.user));
    }
  }

  private restoreFromStorage(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }
    const token = localStorage.getItem(ACCESS_TOKEN_KEY);
    const refresh = localStorage.getItem(REFRESH_TOKEN_KEY);
    const rawUser = localStorage.getItem(USER_KEY);
    if (token && rawUser) {
      try {
        const parsed = JSON.parse(rawUser) as UserSummary;
        this._accessToken.set(token);
        this._refreshToken.set(refresh);
        this._user.set(parsed);
      } catch {
        this.clearSession();
      }
    }
  }
}
