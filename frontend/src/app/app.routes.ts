import { Routes } from '@angular/router';
import { DashboardLayoutComponent } from './layouts/dashboard-layout/dashboard-layout.component';
import { DashboardHomeComponent } from './features/dashboard/dashboard-home.component';
import { DashboardComponent } from './features/dashboard/dashboard.component';
import { ClientasComponent } from './features/clientas/clientas.component';
import { ServiceCatalogComponent } from './features/servicios/service-catalog.component';
import { EquipoComponent } from './features/equipo/equipo.component';
import { ClientBookingComponent } from './features/booking/client-booking.component';
import { LoginComponent } from './features/auth/login.component';
import { StylistScheduleComponent } from './features/horarios/stylist-schedule.component';
import { FinanceReportsComponent } from './features/finanzas/finance-reports.component';
import { authGuard } from './core/auth/auth.guard';
import { roleGuard } from './core/auth/role.guard';

export const routes: Routes = [
  // 1. Vista pública Mobile-First de reserva para clientas (raíz '' y alias 'reservar')
  {
    path: '',
    component: ClientBookingComponent,
    pathMatch: 'full'
  },
  {
    path: 'reservar',
    component: ClientBookingComponent
  },

  // 2. Autenticación de equipo (Pública)
  {
    path: 'login',
    component: LoginComponent
  },

  // 3. Panel Administrativo y de Especialistas protegido con authGuard y roleGuard
  {
    path: 'admin',
    component: DashboardLayoutComponent,
    canActivate: [authGuard],
    children: [
      {
        path: '',
        redirectTo: 'dashboard',
        pathMatch: 'full'
      },
      {
        path: 'dashboard',
        component: DashboardHomeComponent,
        canActivate: [roleGuard(['ADMIN'])]
      },
      {
        path: 'horarios',
        component: StylistScheduleComponent,
        canActivate: [roleGuard(['ADMIN', 'ESTILISTA'])]
      },
      {
        path: 'finanzas',
        component: FinanceReportsComponent,
        canActivate: [roleGuard(['ADMIN'])]
      },
      {
        path: 'citas',
        component: DashboardComponent,
        canActivate: [roleGuard(['ADMIN'])]
      },
      {
        path: 'clientas',
        component: ClientasComponent,
        canActivate: [roleGuard(['ADMIN'])]
      },
      {
        path: 'servicios',
        component: ServiceCatalogComponent,
        canActivate: [roleGuard(['ADMIN'])]
      },
      {
        path: 'equipo',
        component: EquipoComponent,
        canActivate: [roleGuard(['ADMIN'])]
      }
    ]
  },

  // Redirecciones de compatibilidad hacia /admin/*
  {
    path: 'dashboard',
    redirectTo: 'admin/dashboard',
    pathMatch: 'full'
  },
  {
    path: '**',
    redirectTo: ''
  }
];
