import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';
import { UserRole } from '../models/auth.model';

/**
 * Factory Guard funcional para restringir rutas según los roles permitidos ('ADMIN' | 'ESTILISTA').
 * Si el usuario está autenticado pero no posee el rol requerido, lo redirige a su vista base.
 */
export const roleGuard = (allowedRoles: readonly UserRole[]): CanActivateFn => {
  return () => {
    const authService = inject(AuthService);
    const router = inject(Router);

    if (!authService.isAuthenticated()) {
      return router.createUrlTree(['/login']);
    }

    if (authService.hasRole(allowedRoles)) {
      return true;
    }

    const currentRole = authService.userRole();
    if (currentRole === 'ESTILISTA') {
      return router.createUrlTree(['/admin/horarios']);
    }
    if (currentRole === 'ADMIN') {
      return router.createUrlTree(['/admin/dashboard']);
    }

    return router.createUrlTree(['/login']);
  };
};
