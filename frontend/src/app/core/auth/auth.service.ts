import { Injectable, inject, signal, computed } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthResponse, AuthUser, LoginRequest, UserRole } from '../models/auth.model';

const TOKEN_STORAGE_KEY = 'encantadas_jwt_token';
const USER_STORAGE_KEY = 'encantadas_auth_user';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly authUrl = `${environment.apiUrl}/auth`;

  private readonly _token = signal<string | null>(this.readStoredToken());
  private readonly _currentUser = signal<AuthUser | null>(this.readStoredUser());

  // Signals públicos de solo lectura
  readonly token = this._token.asReadonly();
  readonly currentUser = this._currentUser.asReadonly();
  readonly isAuthenticated = computed<boolean>(() => Boolean(this._token() && this._currentUser()));
  readonly userRole = computed<UserRole | null>(() => this._currentUser()?.rol ?? null);

  login(credentials: LoginRequest): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.authUrl}/login`, credentials).pipe(
      tap((response: AuthResponse) => {
        const user: AuthUser = {
          username: credentials.username,
          nombre: response.nombre ?? credentials.username,
          rol: response.rol,
          estilistaId: response.estilistaId
        };
        this.persistSession(response.token, user);
      })
    );
  }

  logout(redirectToLogin = true): void {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem(USER_STORAGE_KEY);
    this._token.set(null);
    this._currentUser.set(null);

    if (redirectToLogin) {
      void this.router.navigate(['/login']);
    }
  }

  hasRole(allowedRoles: readonly UserRole[]): boolean {
    const role = this.userRole();
    return role !== null && allowedRoles.includes(role);
  }

  /**
   * Permite iniciar sesión simulada en modo demostración cuando el backend local está apagado.
   */
  iniciarSesionDemo(username: string, rol: UserRole): AuthResponse {
    const esEstilista = rol === 'ESTILISTA';
    const response: AuthResponse = {
      token: `demo-jwt-token-${rol.toLowerCase()}-${Date.now()}`,
      rol,
      nombre: esEstilista ? 'Valentina Morales' : 'Administradora',
      estilistaId: esEstilista ? 1 : undefined
    };

    const user: AuthUser = {
      username,
      nombre: response.nombre ?? username,
      rol: response.rol,
      estilistaId: response.estilistaId
    };
    this.persistSession(response.token, user);
    return response;
  }

  private persistSession(token: string, user: AuthUser): void {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
    this._token.set(token);
    this._currentUser.set(user);
  }

  private readStoredToken(): string | null {
    if (typeof window === 'undefined') {
      return null;
    }
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  }

  private readStoredUser(): AuthUser | null {
    if (typeof window === 'undefined') {
      return null;
    }
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    try {
      return JSON.parse(raw) as AuthUser;
    } catch {
      localStorage.removeItem(USER_STORAGE_KEY);
      return null;
    }
  }
}
