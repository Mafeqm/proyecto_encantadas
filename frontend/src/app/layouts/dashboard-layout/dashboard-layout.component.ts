import { Component, inject, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import {
  LucideAngularModule,
  LayoutGrid,
  CalendarHeart,
  CalendarOff,
  TrendingUp,
  Users,
  Sparkles,
  UserCheck,
  Bell,
  Menu,
  X,
  Plus,
  LogOut,
  ExternalLink,
  Smartphone
} from 'lucide-angular';
import { UiStateService } from '../../core/services/ui-state.service';
import { AuthService } from '../../core/auth/auth.service';
import { UserRole } from '../../core/models/auth.model';

export type NavIcon = typeof LayoutGrid;

export interface NavItem {
  label: string;
  route: string;
  icon: NavIcon;
  roles: readonly UserRole[];
}

@Component({
  selector: 'app-dashboard-layout',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    LucideAngularModule
  ],
  templateUrl: './dashboard-layout.component.html'
})
export class DashboardLayoutComponent {
  readonly uiState = inject(UiStateService);
  readonly authService = inject(AuthService);

  readonly icons = {
    LayoutGrid,
    CalendarHeart,
    CalendarOff,
    TrendingUp,
    Users,
    Sparkles,
    UserCheck,
    Bell,
    Menu,
    X,
    Plus,
    LogOut,
    ExternalLink,
    Smartphone
  };

  readonly iconStrokeWidth = 1.5;

  private readonly allNavItems: readonly NavItem[] = [
    {
      label: 'Dashboard',
      route: '/admin/dashboard',
      icon: LayoutGrid,
      roles: ['ADMIN']
    },
    {
      label: 'Citas',
      route: '/admin/citas',
      icon: CalendarHeart,
      roles: ['ADMIN']
    },
    {
      label: 'Clientas',
      route: '/admin/clientas',
      icon: Users,
      roles: ['ADMIN']
    },
    {
      label: 'Servicios',
      route: '/admin/servicios',
      icon: Sparkles,
      roles: ['ADMIN']
    },
    {
      label: 'Equipo',
      route: '/admin/equipo',
      icon: UserCheck,
      roles: ['ADMIN']
    },
    {
      label: 'Finanzas',
      route: '/admin/finanzas',
      icon: TrendingUp,
      roles: ['ADMIN']
    },
    {
      label: 'Bloqueos y Horarios',
      route: '/admin/horarios',
      icon: CalendarOff,
      roles: ['ADMIN', 'ESTILISTA']
    }
  ];

  /**
   * Filtra dinámicamente los ítems del Sidebar según AuthService.userRole()
   */
  readonly visibleNavItems = computed<NavItem[]>(() => {
    const role = this.authService.userRole() ?? 'ADMIN';
    return this.allNavItems.filter(item => item.roles.includes(role));
  });

  readonly userDisplayName = computed<string>(
    () => this.authService.currentUser()?.nombre ?? 'Equipo Encantadas'
  );

  readonly userRoleLabel = computed<string>(() =>
    this.authService.userRole() === 'ESTILISTA'
      ? 'Especialista Encantadas'
      : 'Administradora General'
  );

  readonly userInitials = computed<string>(() => {
    const name = this.userDisplayName().trim();
    const parts = name.split(' ');
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return name.substring(0, 2).toUpperCase();
  });

  readonly formattedDate = computed<string>(() => {
    const formatter = new Intl.DateTimeFormat('es-ES', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
    const rawDate = formatter.format(new Date());
    return rawDate.charAt(0).toUpperCase() + rawDate.slice(1);
  });

  onSelectNav(item: NavItem): void {
    this.uiState.setPageTitle(item.label);
    this.uiState.closeMobileSidebar();
  }

  cerrarSesion(): void {
    this.uiState.closeMobileSidebar();
    this.authService.logout(true);
  }
}
