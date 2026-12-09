import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { NativeNavigation } from '@ng-native/router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Observable, catchError, finalize, shareReplay, tap, throwError } from 'rxjs';
import { ApiConfigService } from '../config/api-config.service';
import { AuthResponse, LoginPayload, RegisterPayload, RoleName, UserSummary } from './auth.models';

const ACCESS_TOKEN_KEY = 'tazy.access_token';
const REFRESH_TOKEN_KEY = 'tazy.refresh_token';
const USER_KEY = 'tazy.user';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly nativeNav = inject(NativeNavigation, { optional: true });
  private readonly apiConfig = inject(ApiConfigService);

  private readonly _accessToken = signal<string | null>(null);
  private readonly _refreshToken = signal<string | null>(null);
  private readonly _user = signal<UserSummary | null>(null);
  private refreshInFlight$: Observable<AuthResponse> | null = null;
  private readyPromise: Promise<void> | null = null;

  readonly user = this._user.asReadonly();
  readonly accessToken = this._accessToken.asReadonly();
  readonly isAuthenticated = computed(() => Boolean(this._accessToken() && this._user()));
  readonly roles = computed<RoleName[]>(() => this._user()?.roles ?? []);

  private authUrl(path: string): string {
    return `${this.apiConfig.apiUrl()}/api/v1/auth${path}`;
  }

  init(): Promise<void> {
    if (!this.readyPromise) {
      this.readyPromise = this.restoreFromStorage();
    }
    return this.readyPromise;
  }

  whenReady(): Promise<void> {
    return this.init();
  }

  hasAnyRole(allowed: readonly RoleName[]): boolean {
    if (allowed.length === 0) return true;
    const current = this.roles();
    return allowed.some((r) => current.includes(r));
  }

  login(payload: LoginPayload): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(this.authUrl('/login'), payload)
      .pipe(tap((res) => this.persistSession(res)));
  }

  register(payload: RegisterPayload): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(this.authUrl('/register'), payload)
      .pipe(tap((res) => this.persistSession(res)));
  }

  refreshSession(): Observable<AuthResponse> {
    const refreshToken = this._refreshToken();
    if (!refreshToken) {
      return throwError(() => new Error('No refresh token available'));
    }
    if (!this.refreshInFlight$) {
      this.refreshInFlight$ = this.http
        .post<AuthResponse>(this.authUrl('/refresh'), { refreshToken })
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
    return this.http.get<UserSummary>(this.authUrl('/me')).pipe(
      tap((user) => {
        this._user.set(user);
        void AsyncStorage.setItem(USER_KEY, JSON.stringify(user)).catch(() => undefined);
      })
    );
  }

  logout(redirectToLogin = true): void {
    const refreshToken = this._refreshToken();
    this.clearSession();
    if (refreshToken) {
      this.http.post<void>(this.authUrl('/logout'), { refreshToken }).subscribe({
        error: () => undefined,
      });
    }
    if (redirectToLogin) {
      if (this.nativeNav) {
        void this.nativeNav.reset(['/login']);
      } else {
        void this.router.navigate(['/login'], { replaceUrl: true });
      }
    }
  }

  clearSession(): void {
    this._accessToken.set(null);
    this._refreshToken.set(null);
    this._user.set(null);
    void AsyncStorage.multiRemove([ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY, USER_KEY]).catch(
      () => undefined
    );
  }

  private persistSession(res: AuthResponse): void {
    this._accessToken.set(res.accessToken);
    this._refreshToken.set(res.refreshToken);
    this._user.set(res.user);
    void AsyncStorage.multiSet([
      [ACCESS_TOKEN_KEY, res.accessToken],
      [REFRESH_TOKEN_KEY, res.refreshToken],
      [USER_KEY, JSON.stringify(res.user)],
    ]).catch(() => undefined);
  }

  private async restoreFromStorage(): Promise<void> {
    await this.apiConfig.init();
    try {
      const pairs = await AsyncStorage.multiGet([ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY, USER_KEY]);
      const token = pairs[0]?.[1] ?? null;
      const refresh = pairs[1]?.[1] ?? null;
      const rawUser = pairs[2]?.[1] ?? null;
      if (token && rawUser) {
        const parsed = JSON.parse(rawUser) as UserSummary;
        this._accessToken.set(token);
        this._refreshToken.set(refresh);
        this._user.set(parsed);
      }
    } catch {
      this.clearSession();
    }
  }
}
