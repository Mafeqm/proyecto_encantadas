import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { AuthService } from './auth.service';

/**
 * Prefijos de endpoints públicos que no requieren token JWT (Reserva sin fricción)
 */
const PUBLIC_ENDPOINTS: readonly string[] = [
  '/api/auth/login',
  '/api/citas/reservar-publica',
  '/api/citas/disponibilidad',
  '/api/servicios'
];

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);
  const token = authService.token();

  const isPublicGetCatalog = req.method === 'GET' && req.url.includes('/api/servicios');
  const isPublicBookingOrAuth = PUBLIC_ENDPOINTS.some(
    endpoint => endpoint !== '/api/servicios' && req.url.includes(endpoint)
  );
  const isPublicEndpoint = isPublicGetCatalog || isPublicBookingOrAuth;

  const authReq =
    token && !isPublicEndpoint
      ? req.clone({
          setHeaders: {
            Authorization: `Bearer ${token}`
          }
        })
      : req;

  return next(authReq).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && error.status === 401 && !isPublicEndpoint) {
        authService.logout(true);
      }
      return throwError(() => error);
    })
  );
};
