import { Injectable, inject, signal, computed } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Observable, tap, catchError, finalize, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  BloqueoHorario,
  CrearBloqueoHorarioRequest
} from '../models/bloqueo-horario.model';

@Injectable({
  providedIn: 'root'
})
export class BloqueoHorarioService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/bloqueos`;

  private readonly _bloqueos = signal<BloqueoHorario[]>([]);
  private readonly _loading = signal<boolean>(false);
  private readonly _error = signal<string | null>(null);

  readonly bloqueos = this._bloqueos.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly error = this._error.asReadonly();

  /**
   * Bloqueos activos ordenados cronológicamente por fecha y hora de inicio
   */
  readonly bloqueosOrdenados = computed<BloqueoHorario[]>(() =>
    [...this._bloqueos()].sort((a, b) => {
      const cmpFecha = a.fecha.localeCompare(b.fecha);
      return cmpFecha !== 0 ? cmpFecha : a.horaInicio.localeCompare(b.horaInicio);
    })
  );

  /**
   * GET /api/bloqueos?estilistaId=X(&fecha=YYYY-MM-DD)
   */
  listarPorEstilista(estilistaId: number, fecha?: string): Observable<BloqueoHorario[]> {
    this._loading.set(true);
    this._error.set(null);

    let params = new HttpParams().set('estilistaId', estilistaId.toString());
    if (fecha) {
      params = params.set('fecha', fecha);
    }

    return this.http.get<BloqueoHorario[]>(this.baseUrl, { params }).pipe(
      tap((lista: BloqueoHorario[]) => this._bloqueos.set(lista)),
      catchError((err: HttpErrorResponse) => {
        const msg = err.error?.message ?? 'No se pudieron obtener los bloqueos de horario.';
        this._error.set(msg);
        return throwError(() => err);
      }),
      finalize(() => this._loading.set(false))
    );
  }

  /**
   * POST /api/bloqueos
   */
  crear(dto: CrearBloqueoHorarioRequest): Observable<BloqueoHorario> {
    return this.crearBloqueo(dto);
  }

  crearBloqueo(dto: CrearBloqueoHorarioRequest): Observable<BloqueoHorario> {
    this._loading.set(true);
    this._error.set(null);

    return this.http.post<BloqueoHorario>(this.baseUrl, dto).pipe(
      tap((nuevo: BloqueoHorario) => {
        this._bloqueos.update(actuales => [...actuales, nuevo]);
      }),
      catchError((err: HttpErrorResponse) => {
        const msg =
          err.status === 409
            ? err.error?.message ??
              'Conflicto de horario: Ya existen citas agendadas con clientas en esta franja.'
            : err.error?.message ?? 'Error al registrar el bloqueo de horario.';
        this._error.set(msg);
        return throwError(() => err);
      }),
      finalize(() => this._loading.set(false))
    );
  }

  /**
   * DELETE /api/bloqueos/{id}
   */
  eliminar(id: number): Observable<void> {
    return this.eliminarBloqueo(id);
  }

  eliminarBloqueo(id: number): Observable<void> {
    this._loading.set(true);
    this._error.set(null);

    return this.http.delete<void>(`${this.baseUrl}/${id}`).pipe(
      tap(() => {
        this._bloqueos.update(actuales => actuales.filter(b => b.id !== id));
      }),
      catchError((err: HttpErrorResponse) => {
        const msg = err.error?.message ?? 'No se pudo eliminar el bloqueo de horario.';
        this._error.set(msg);
        return throwError(() => err);
      }),
      finalize(() => this._loading.set(false))
    );
  }
}
