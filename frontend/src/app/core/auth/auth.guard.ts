import { inject } from '@angular/core';
import { CanActivateFn, Router, ActivatedRouteSnapshot } from '@angular/router';
import { AuthService } from './auth.service';
import { UserRole } from '../models/auth.model';
export { roleGuard } from './role.guard';

/**
 * Guard funcional para proteger el panel administrativo (/admin) y gestión de estilistas.
 * Deja libre el acceso público a la vista de reservas de clientas.
 */
export const authGuard: CanActivateFn = (route: ActivatedRouteSnapshot) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (!authService.isAuthenticated()) {
    return router.createUrlTree(['/login']);
  }

  const requiredRoles = route.data['roles'] as readonly UserRole[] | undefined;
  if (requiredRoles && requiredRoles.length > 0 && !authService.hasRole(requiredRoles)) {
    const role = authService.userRole();
    return router.createUrlTree([role === 'ESTILISTA' ? '/admin/horarios' : '/']);
  }

  return true;
};
