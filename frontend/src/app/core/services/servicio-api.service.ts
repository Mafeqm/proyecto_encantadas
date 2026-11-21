import { Injectable, inject, signal, computed } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, tap, catchError, finalize, throwError } from 'rxjs';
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
  private readonly _loadingEstilistas = signal<boolean>(false);
  private readonly _error = signal<string | null>(null);

  readonly servicios = this._servicios.asReadonly();
  readonly estilistasActivas = this._estilistasActivas.asReadonly();
  readonly loading = this._loading.asReadonly();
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
   * Obtiene el catálogo completo desde GET /api/servicios y actualiza la caché reactiva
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
      tap((catalogo: Servicio[]) => this._servicios.set(catalogo)),
      catchError((err: HttpErrorResponse) => {
        const message = err.error?.message ?? 'No fue posible cargar el catálogo de servicios.';
        this._error.set(message);
        return throwError(() => err);
      }),
      finalize(() => this._loading.set(false))
    );
  }

  /**
   * Obtiene las estilistas activas desde GET /api/estilistas?activas=true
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
}
