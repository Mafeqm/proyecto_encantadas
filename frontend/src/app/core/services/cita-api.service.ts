import { Injectable, inject, signal, computed } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Observable, tap, map, catchError, finalize, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  CitaRequest,
  CitaResponse,
  CompletarCitaRequest,
  FranjaDisponible
} from '../models/cita.model';

/** Hora límite estricta para iniciar la última cita del día en Encantadas */
const HORA_LIMITE_ULTIMA_CITA = '18:30';

@Injectable({
  providedIn: 'root'
})
export class CitaApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/citas`;

  private readonly _citasDelDia = signal<CitaResponse[]>([]);
  private readonly _franjasDisponibles = signal<FranjaDisponible[]>([]);
  private readonly _loading = signal<boolean>(false);
  private readonly _error = signal<string | null>(null);

  readonly citasDelDia = this._citasDelDia.asReadonly();
  readonly franjasDisponibles = this._franjasDisponibles.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly error = this._error.asReadonly();

  // KPIs financieros reactivos basados en las citas cargadas en el Dashboard
  readonly totalRecaudado = computed<number>(() =>
    this._citasDelDia()
      .filter(c => c.estado === 'COMPLETADA')
      .reduce((acc, c) => acc + (c.valorFinal ?? 0), 0)
  );

  readonly totalComisionesEstilistas = computed<number>(() =>
    this._citasDelDia()
      .filter(c => c.estado === 'COMPLETADA')
      .reduce((acc, c) => acc + (c.comisionEstilista ?? 0), 0)
  );

  /**
   * GET /api/citas/disponibilidad?fecha=YYYY-MM-DD(&estilistaId=X)&servicioId=Y
   * Recibe las franjas libres reales descontando citas previas, bloqueos de horario
   * y asegurando en cliente el horario operativo 09:00–19:00 y límite de última cita a las 18:30.
   */
  obtenerDisponibilidad(
    fecha: string,
    estilistaId: number | null,
    servicioId: number
  ): Observable<FranjaDisponible[]> {
    this._loading.set(true);
    this._error.set(null);

    let params = new HttpParams()
      .set('fecha', fecha)
      .set('servicioId', servicioId.toString());

    if (estilistaId !== null) {
      params = params.set('estilistaId', estilistaId.toString());
    }

    return this.http.get<FranjaDisponible[]>(`${this.baseUrl}/disponibilidad`, { params }).pipe(
      map((franjas: FranjaDisponible[]) =>
        franjas.filter(
          franja =>
            franja.disponible &&
            franja.horaInicio >= '09:00' &&
            franja.horaInicio <= HORA_LIMITE_ULTIMA_CITA
        )
      ),
      tap((franjasFiltradas: FranjaDisponible[]) =>
        this._franjasDisponibles.set(franjasFiltradas)
      ),
      catchError((err: HttpErrorResponse) => {
        const msg = err.error?.message ?? 'Error al consultar la disponibilidad de horarios.';
        this._error.set(msg);
        this._franjasDisponibles.set([]);
        return throwError(() => err);
      }),
      finalize(() => this._loading.set(false))
    );
  }

  /**
   * POST /api/citas/reservar-publica
   * Reserva pública sin fricción (sin token JWT, solo nombre, WhatsApp, estilista, servicio y horario).
   */
  crearCitaPublica(dto: CitaRequest): Observable<CitaResponse> {
    this._loading.set(true);
    this._error.set(null);

    return this.http.post<CitaResponse>(`${this.baseUrl}/reservar-publica`, dto).pipe(
      tap((nuevaCita: CitaResponse) => {
        this._citasDelDia.update(citas => [...citas, nuevaCita]);
      }),
      catchError((err: HttpErrorResponse) => {
        const msg =
          err.error?.message ?? 'El horario seleccionado ya no se encuentra disponible.';
        this._error.set(msg);
        return throwError(() => err);
      }),
      finalize(() => this._loading.set(false))
    );
  }

  /**
   * GET /api/citas?fecha=YYYY-MM-DD
   * Obtiene la agenda del día para el Dashboard administrativo.
   */
  obtenerCitasPorFecha(fecha: string): Observable<CitaResponse[]> {
    this._loading.set(true);
    this._error.set(null);

    const params = new HttpParams().set('fecha', fecha);

    return this.http.get<CitaResponse[]>(this.baseUrl, { params }).pipe(
      tap((citas: CitaResponse[]) => this._citasDelDia.set(citas)),
      catchError((err: HttpErrorResponse) => {
        const msg = err.error?.message ?? 'No se pudieron cargar las citas para la fecha indicada.';
        this._error.set(msg);
        return throwError(() => err);
      }),
      finalize(() => this._loading.set(false))
    );
  }

  /**
   * PUT /api/citas/{id}/completar
   * Marca una cita como COMPLETADA aplicando regla de comisión (45% estándar / 50% en promoción).
   */
  completarCita(
    id: number,
    enPromocion: boolean,
    valorFinal?: number
  ): Observable<CitaResponse> {
    this._loading.set(true);
    this._error.set(null);

    const citaActual = this._citasDelDia().find(c => c.id === id);
    const payload: CompletarCitaRequest = {
      valorFinal: valorFinal ?? citaActual?.precioBase ?? 0,
      enPromocion
    };

    return this.http.put<CitaResponse>(`${this.baseUrl}/${id}/completar`, payload).pipe(
      tap((actualizada: CitaResponse) => {
        this._citasDelDia.update(lista =>
          lista.map(cita => (cita.id === id ? actualizada : cita))
        );
      }),
      catchError((err: HttpErrorResponse) => {
        const msg = err.error?.message ?? 'No fue posible completar la cita.';
        this._error.set(msg);
        return throwError(() => err);
      }),
      finalize(() => this._loading.set(false))
    );
  }

  /**
   * PUT /api/citas/{id}/cancelar-retraso
   * Cancela la cita cuando la clienta supera los 15 minutos de tolerancia.
   */
  cancelarPorRetraso(id: number): Observable<CitaResponse> {
    this._loading.set(true);
    this._error.set(null);

    return this.http.put<CitaResponse>(`${this.baseUrl}/${id}/cancelar-retraso`, {}).pipe(
      tap((cancelada: CitaResponse) => {
        this._citasDelDia.update(lista =>
          lista.map(cita => (cita.id === id ? cancelada : cita))
        );
      }),
      catchError((err: HttpErrorResponse) => {
        const msg = err.error?.message ?? 'No se pudo cancelar la cita por retraso.';
        this._error.set(msg);
        return throwError(() => err);
      }),
      finalize(() => this._loading.set(false))
    );
  }
}
