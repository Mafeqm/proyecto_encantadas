import { Injectable, signal, computed } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class UiStateService {
  private readonly _pageTitle = signal<string>('Dashboard');
  private readonly _sidebarOpen = signal<boolean>(false);
  private readonly _isSidebarCollapsed = signal<boolean>(false);
  private readonly _unreadNotifications = signal<number>(3);

  /** Título de la vista activa para mostrar en el Topbar */
  readonly pageTitle = this._pageTitle.asReadonly();

  /** Estado de apertura del menú lateral en dispositivos móviles */
  readonly sidebarOpen = this._sidebarOpen.asReadonly();
  readonly isSidebarOpen = this._sidebarOpen.asReadonly();

  readonly isSidebarCollapsed = this._isSidebarCollapsed.asReadonly();
  readonly unreadNotifications = this._unreadNotifications.asReadonly();

  /** Indicador reactivo para el punto Ámbar de notificaciones */
  readonly hasNotifications = computed<boolean>(() => this._unreadNotifications() > 0);

  setPageTitle(title: string): void {
    this._pageTitle.set(title);
  }

  openMobileSidebar(): void {
    this._sidebarOpen.set(true);
  }

  toggleMobileSidebar(): void {
    this._sidebarOpen.update(open => !open);
  }

  closeMobileSidebar(): void {
    this._sidebarOpen.set(false);
  }

  toggleDesktopCollapse(): void {
    this._isSidebarCollapsed.update(collapsed => !collapsed);
  }

  clearNotifications(): void {
    this._unreadNotifications.set(0);
  }
}
