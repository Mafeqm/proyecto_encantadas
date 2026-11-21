import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Observable, tap, catchError, finalize, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ReporteFinancieroResponse } from '../models/reporte-financiero.model';

@Injectable({
  providedIn: 'root'
})
export class ReporteApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/reportes/finanzas`;

  private readonly _reporteActual = signal<ReporteFinancieroResponse | null>(null);
  private readonly _loading = signal<boolean>(false);
  private readonly _error = signal<string | null>(null);

  readonly reporteActual = this._reporteActual.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly error = this._error.asReadonly();

  /**
   * Consume GET /api/reportes/finanzas?fechaInicio=YYYY-MM-DD&fechaFin=YYYY-MM-DD(&estilistaId=X)
   */
  obtenerReporteFinanzas(
    fechaInicio: string,
    fechaFin: string,
    estilistaId: number | null = null
  ): Observable<ReporteFinancieroResponse> {
    this._loading.set(true);
    this._error.set(null);

    let params = new HttpParams()
      .set('fechaInicio', fechaInicio)
      .set('fechaFin', fechaFin);

    if (estilistaId !== null) {
      params = params.set('estilistaId', estilistaId.toString());
    }

    return this.http.get<ReporteFinancieroResponse>(this.baseUrl, { params }).pipe(
      tap((reporte: ReporteFinancieroResponse) => {
        this._reporteActual.set(reporte);
      }),
      catchError((err: HttpErrorResponse) => {
        const msg =
          err.error?.message ??
          'No fue posible obtener el reporte financiero para el periodo seleccionado.';
        this._error.set(msg);
        return throwError(() => err);
      }),
      finalize(() => this._loading.set(false))
    );
  }
}
