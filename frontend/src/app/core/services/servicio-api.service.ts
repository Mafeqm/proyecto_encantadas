import { Injectable, inject, signal, computed } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, tap, map, catchError, finalize, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  CategoriaServicio,
  Servicio,
  ServiciosPorCategoria
} from '../models/servicio.model';
import { Estilista } from '../models/estilista.model';

@Injectable({
  providedIn: 'root'
})
export class ServicioApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/servicios`;
  private readonly estilistasUrl = `${environment.apiUrl}/estilistas`;

  private readonly _servicios = signal<Servicio[]>([]);
  private readonly _estilistasActivas = signal<Estilista[]>([]);
  private readonly _loading = signal<boolean>(false);
  private readonly _saving = signal<boolean>(false);
  private readonly _loadingEstilistas = signal<boolean>(false);
  private readonly _error = signal<string | null>(null);

  readonly servicios = this._servicios.asReadonly();
  readonly estilistasActivas = this._estilistasActivas.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly saving = this._saving.asReadonly();
  readonly loadingEstilistas = this._loadingEstilistas.asReadonly();
  readonly error = this._error.asReadonly();

  /**
   * Signal computado que agrupa automáticamente el catálogo por las 3 categorías oficiales
   */
  readonly serviciosPorCategoria = computed<ServiciosPorCategoria>(() => {
    const initial: ServiciosPorCategoria = {
      'Uñas': [],
      'Cejas y Rostro': [],
      'Pestañas': []
    };

    for (const servicio of this._servicios()) {
      if (servicio.activo !== false && initial[servicio.categoria]) {
        initial[servicio.categoria].push(servicio);
      }
    }

    return initial;
  });

  readonly categoriasDisponibles = computed<CategoriaServicio[]>(() => [
    'Uñas',
    'Cejas y Rostro',
    'Pestañas'
  ]);

  /**
   * GET /api/servicios: Obtiene el catálogo completo y normaliza las URLs de galería
   */
  cargarCatalogo(forceRefresh = false): Observable<Servicio[]> {
    if (!forceRefresh && this._servicios().length > 0) {
      return new Observable<Servicio[]>(observer => {
        observer.next(this._servicios());
        observer.complete();
      });
    }

    this._loading.set(true);
    this._error.set(null);

    return this.http.get<Servicio[]>(this.baseUrl).pipe(
      map((catalogo: Servicio[]) => catalogo.map(s => this.normalizarServicio(s))),
      tap((catalogoNormalizado: Servicio[]) => this._servicios.set(catalogoNormalizado)),
      catchError((err: HttpErrorResponse) => {
        const message = err.error?.message ?? 'No fue posible cargar el catálogo de servicios.';
        this._error.set(message);
        return throwError(() => err);
      }),
      finalize(() => this._loading.set(false))
    );
  }

  /**
   * POST /api/servicios (multipart/form-data): Crea un servicio con 1 a 5 fotos y actualiza el Signal
   */
  crearServicio(formData: FormData): Observable<Servicio> {
    this._saving.set(true);
    this._error.set(null);

    return this.http.post<Servicio>(this.baseUrl, formData).pipe(
      map((creado: Servicio) => this.normalizarServicio(creado)),
      tap((creadoNormalizado: Servicio) => {
        this._servicios.update(lista => [creadoNormalizado, ...lista]);
      }),
      catchError((err: HttpErrorResponse) => {
        const message = err.error?.message ?? 'No fue posible crear el servicio.';
        this._error.set(message);
        return throwError(() => err);
      }),
      finalize(() => this._saving.set(false))
    );
  }

  /**
   * PUT /api/servicios/{id} (multipart/form-data): Actualiza servicio y galería, refrescando el Signal
   */
  actualizarServicio(id: number, formData: FormData): Observable<Servicio> {
    this._saving.set(true);
    this._error.set(null);

    return this.http.put<Servicio>(`${this.baseUrl}/${id}`, formData).pipe(
      map((actualizado: Servicio) => this.normalizarServicio(actualizado)),
      tap((actualizadoNormalizado: Servicio) => {
        this._servicios.update(lista =>
          lista.map(srv => (srv.id === id ? actualizadoNormalizado : srv))
        );
      }),
      catchError((err: HttpErrorResponse) => {
        const message = err.error?.message ?? 'No fue posible actualizar el servicio.';
        this._error.set(message);
        return throwError(() => err);
      }),
      finalize(() => this._saving.set(false))
    );
  }

  /**
   * DELETE /api/servicios/{id}: Elimina el servicio y sus archivos locales del servidor
   */
  eliminarServicio(id: number): Observable<void> {
    this._saving.set(true);
    this._error.set(null);

    return this.http.delete<void>(`${this.baseUrl}/${id}`).pipe(
      tap(() => {
        this._servicios.update(lista => lista.filter(srv => srv.id !== id));
      }),
      catchError((err: HttpErrorResponse) => {
        const message = err.error?.message ?? 'No fue posible eliminar el servicio.';
        this._error.set(message);
        return throwError(() => err);
      }),
      finalize(() => this._saving.set(false))
    );
  }

  /**
   * GET /api/estilistas?activas=true
   */
  cargarEstilistasActivas(): Observable<Estilista[]> {
    this._loadingEstilistas.set(true);

    return this.http.get<Estilista[]>(`${this.estilistasUrl}?activas=true`).pipe(
      tap((lista: Estilista[]) =>
        this._estilistasActivas.set(lista.filter(est => est.activa !== false))
      ),
      catchError((err: HttpErrorResponse) => {
        const message = err.error?.message ?? 'No fue posible cargar las estilistas activas.';
        this._error.set(message);
        return throwError(() => err);
      }),
      finalize(() => this._loadingEstilistas.set(false))
    );
  }

  /**
   * Resuelve rutas relativas del servidor Spring Boot (ej. /uploads/servicios/abc.jpg)
   * hacia la URL completa http://localhost:8080/uploads/servicios/abc.jpg.
   */
  resolveImageUrl(url: string | null | undefined): string {
    if (!url) {
      return '';
    }
    if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('blob:')) {
      return url;
    }
    const normalizedPath = url.startsWith('/') ? url : `/${url}`;
    return `${environment.serverUrl}${normalizedPath}`;
  }

  private normalizarServicio(srv: Servicio): Servicio {
    const urls = (srv.imagenesUrls ?? []).map(u => this.resolveImageUrl(u)).filter(Boolean);
    const principal = srv.imagenPrincipalUrl
      ? this.resolveImageUrl(srv.imagenPrincipalUrl)
      : urls[0];

    return {
      ...srv,
      imagenesUrls: urls,
      imagenPrincipalUrl: principal
    };
  }
}
