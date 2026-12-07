import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  OnInit,
  DestroyRef,
  inject,
  signal,
  computed,
  effect,
  untracked
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  LucideAngularModule,
  TrendingUp,
  Wallet,
  Sparkles,
  CalendarCheck,
  AlertTriangle,
  Download,
  ChevronDown,
  ChevronUp,
  Filter,
  Calendar,
  Users,
  CheckCircle2
} from 'lucide-angular';
import { ReporteApiService } from '../../core/services/reporte-api.service';
import { ServicioApiService } from '../../core/services/servicio-api.service';
import { Estilista } from '../../core/models/estilista.model';
import {
  DetalleCitaFinanza,
  LiquidacionEstilista,
  PeriodoReporte,
  ReporteFinancieroResponse
} from '../../core/models/reporte-financiero.model';

export interface CitaMuestraFinanza {
  citaId: number;
  fecha: string;          // YYYY-MM-DD
  fechaHoraInicio: string;
  estilistaId: number;
  nombreEstilista: string;
  avatarUrl: string;
  nombreClienta: string;
  nombreServicio: string;
  valorFinal: number;
  enPromocion: boolean;
  estado: 'COMPLETADA' | 'CANCELADA_POR_RETRASO' | 'CONFIRMADA';
}

export interface OpcionPeriodo {
  codigo: PeriodoReporte;
  etiqueta: string;
}

@Component({
  selector: 'app-finance-reports',
  standalone: true,
  imports: [CommonModule, FormsModule, LucideAngularModule],
  templateUrl: './finance-reports.component.html'
})
export class FinanceReportsComponent implements OnInit {
  private readonly destroyRef = inject(DestroyRef);
  readonly reporteApi = inject(ReporteApiService);
  readonly servicioApi = inject(ServicioApiService);

  readonly icons = {
    TrendingUp,
    Wallet,
    Sparkles,
    CalendarCheck,
    AlertTriangle,
    Download,
    ChevronDown,
    ChevronUp,
    Filter,
    Calendar,
    Users,
    CheckCircle2
  };

  readonly iconStrokeWidth = 1.5;

  private readonly copFormatter = new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
    minimumFractionDigits: 0
  });

  // ==================== 1. BARRA DE FILTROS REACTIVA ====================
  readonly periodos: readonly OpcionPeriodo[] = [
    { codigo: 'HOY', etiqueta: 'Hoy' },
    { codigo: 'SEMANA', etiqueta: 'Esta Semana' },
    { codigo: 'QUINCENA', etiqueta: 'Quincena' },
    { codigo: 'MES', etiqueta: 'Este Mes' },
    { codigo: 'PERSONALIZADO', etiqueta: 'Personalizado' }
  ];

  readonly periodoSeleccionado = signal<PeriodoReporte>('MES');

  private readonly rangoInicialMes = this.calcularRangoPorPeriodo('MES');
  readonly fechaInicio = signal<string>(this.rangoInicialMes.inicio);
  readonly fechaFin = signal<string>(this.rangoInicialMes.fin);
  readonly estilistaSeleccionadaId = signal<number | null>(null);

  private readonly fallbackEstilistas: Estilista[] = [
    {
      id: 1,
      nombre: 'Valentina Morales',
      avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
      activa: true
    },
    {
      id: 2,
      nombre: 'Camila Restrepo',
      avatarUrl: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=200&q=80',
      activa: true
    },
    {
      id: 3,
      nombre: 'Sofía Mendoza',
      avatarUrl: 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=200&q=80',
      activa: true
    },
    {
      id: 4,
      nombre: 'Mariana Duarte',
      avatarUrl: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=200&q=80',
      activa: true
    }
  ];

  readonly estilistasFiltro = computed<Estilista[]>(() => {
    const reales = this.servicioApi.estilistasActivas();
    return reales.length > 0 ? reales : this.fallbackEstilistas;
  });

  // ==================== 2. ESTADO DE EXPANSIÓN Y CITAS DE MUESTRA ====================
  readonly estilistasExpandidasIds = signal<ReadonlySet<number>>(new Set<number>());
  readonly backendConectado = signal<boolean>(true);
  readonly citasMuestraFinanzas = signal<CitaMuestraFinanza[]>(this.construirCitasMuestra());

  /**
   * Computed Signal de respaldo: aplica las reglas financieras reales sobre citasMuestraFinanzas
   * cuando el backend no está conectado (filtrando por rango de fechas y estilista).
   */
  readonly reporteLocalMuestra = computed<ReporteFinancieroResponse>(() => {
    const inicio = this.fechaInicio();
    const fin = this.fechaFin();
    const estFiltro = this.estilistaSeleccionadaId();

    const filtradas = this.citasMuestraFinanzas().filter(c => {
      const enRango = c.fecha >= inicio && c.fecha <= fin;
      const deEstilista = estFiltro === null || c.estilistaId === estFiltro;
      return enRango && deEstilista;
    });

    let ingresosTotales = 0;
    let comisionesTotales = 0;
    let gananciaNetaSalon = 0;
    let totalCompletadas = 0;
    let totalCanceladasRetraso = 0;

    const porEstilista = new Map<number, LiquidacionEstilista>();

    for (const cita of filtradas) {
      if (cita.estado === 'CANCELADA_POR_RETRASO') {
        totalCanceladasRetraso++;
        continue;
      }
      if (cita.estado !== 'COMPLETADA') {
        continue;
      }

      totalCompletadas++;
      const porcentaje: 45 | 50 = cita.enPromocion ? 50 : 45;
      const comision = Math.round(cita.valorFinal * (porcentaje / 100));
      const gananciaSalon = cita.valorFinal - comision;

      ingresosTotales += cita.valorFinal;
      comisionesTotales += comision;
      gananciaNetaSalon += gananciaSalon;

      const detalle: DetalleCitaFinanza = {
        citaId: cita.citaId,
        fechaHoraInicio: cita.fechaHoraInicio,
        nombreClienta: cita.nombreClienta,
        nombreServicio: cita.nombreServicio,
        valorFinal: cita.valorFinal,
        enPromocion: cita.enPromocion,
        porcentajeComision: porcentaje,
        comisionEstilista: comision,
        gananciaSalon
      };

      const existente = porEstilista.get(cita.estilistaId);
      if (existente) {
        existente.cantidadServiciosNormales += cita.enPromocion ? 0 : 1;
        existente.cantidadServiciosPromo += cita.enPromocion ? 1 : 0;
        existente.totalServiciosCompletados += 1;
        existente.totalFacturado += cita.valorFinal;
        existente.comisionAPagar += comision;
        existente.gananciaSalon += gananciaSalon;
        existente.detallesCitas.push(detalle);
      } else {
        porEstilista.set(cita.estilistaId, {
          estilistaId: cita.estilistaId,
          nombre: cita.nombreEstilista,
          avatarUrl: cita.avatarUrl,
          cantidadServiciosNormales: cita.enPromocion ? 0 : 1,
          cantidadServiciosPromo: cita.enPromocion ? 1 : 0,
          totalServiciosCompletados: 1,
          totalFacturado: cita.valorFinal,
          comisionAPagar: comision,
          gananciaSalon,
          detallesCitas: [detalle]
        });
      }
    }

    const liquidaciones = Array.from(porEstilista.values()).sort(
      (a, b) => b.totalFacturado - a.totalFacturado
    );

    return {
      fechaInicio: inicio,
      fechaFin: fin,
      ingresosTotales,
      comisionesTotalesAPagar: comisionesTotales,
      gananciaNetaSalon,
      totalCitasCompletadas: totalCompletadas,
      totalCitasCanceladasPorRetraso: totalCanceladasRetraso,
      liquidacionesPorEstilista: liquidaciones
    };
  });

  // ==================== 3. KPIs COMPUTADOS DESDE REPORTE ACTIVO ====================
  readonly reporte = computed<ReporteFinancieroResponse | null>(() => {
    if (this.backendConectado()) {
      return this.reporteApi.reporteActual();
    }
    return this.reporteLocalMuestra();
  });

  readonly ingresosTotales = computed<number>(
    () => this.reporte()?.ingresosTotales ?? 0
  );

  readonly comisionesAPagar = computed<number>(
    () => this.reporte()?.comisionesTotalesAPagar ?? 0
  );

  readonly gananciaNetaSalon = computed<number>(
    () => this.reporte()?.gananciaNetaSalon ?? 0
  );

  readonly totalCitasCompletadas = computed<number>(
    () => this.reporte()?.totalCitasCompletadas ?? 0
  );

  readonly totalCanceladasRetraso = computed<number>(
    () => this.reporte()?.totalCitasCanceladasPorRetraso ?? 0
  );

  readonly liquidaciones = computed<LiquidacionEstilista[]>(
    () => this.reporte()?.liquidacionesPorEstilista ?? []
  );

  constructor() {
    /**
     * Effect reactivo: consulta automáticamente al backend cada vez que cambien
     * fechaInicio, fechaFin o estilistaSeleccionadaId.
     */
    effect(() => {
      const inicio = this.fechaInicio();
      const fin = this.fechaFin();
      const estilistaId = this.estilistaSeleccionadaId();

      if (!inicio || !fin || inicio > fin) {
        return;
      }

      untracked(() => {
        this.consultarReporte(inicio, fin, estilistaId);
      });
    });
  }

  ngOnInit(): void {
    this.servicioApi
      .cargarEstilistasActivas()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        error: () => {
          // Mantiene lista fallbackEstilistas en caso de desconexión temporal
        }
      });
  }

  seleccionarPeriodo(periodo: PeriodoReporte): void {
    this.periodoSeleccionado.set(periodo);
    if (periodo !== 'PERSONALIZADO') {
      const rango = this.calcularRangoPorPeriodo(periodo);
      this.fechaInicio.set(rango.inicio);
      this.fechaFin.set(rango.fin);
    }
  }

  actualizarFechaInicio(nuevaFecha: string): void {
    this.fechaInicio.set(nuevaFecha);
  }

  actualizarFechaFin(nuevaFecha: string): void {
    this.fechaFin.set(nuevaFecha);
  }

  seleccionarEstilistaFiltro(valor: string): void {
    const parsed = valor === '' ? null : Number(valor);
    this.estilistaSeleccionadaId.set(Number.isNaN(parsed) ? null : parsed);
  }

  toggleExpandirEstilista(estilistaId: number): void {
    this.estilistasExpandidasIds.update(setActual => {
      const nuevo = new Set(setActual);
      if (nuevo.has(estilistaId)) {
        nuevo.delete(estilistaId);
      } else {
        nuevo.add(estilistaId);
      }
      return nuevo;
    });
  }

  estaExpandida(estilistaId: number): boolean {
    return this.estilistasExpandidasIds().has(estilistaId);
  }

  /**
   * Exporta y descarga directamente desde TypeScript un archivo .csv (con BOM UTF-8 para Excel)
   * que contiene el resumen de liquidación y el desglose de citas completadas del periodo filtrado.
   */
  exportarLiquidacionCSV(): void {
    const datos: ReporteFinancieroResponse | null = this.reporte();
    if (!datos) {
      return;
    }

    const lineas: string[] = [];

    // 1. Cabecera del reporte general
    lineas.push('SALON ENCANTADAS - REPORTE DE FINANZAS Y LIQUIDACION DE COMISIONES');
    lineas.push(`Periodo Desde;,${datos.fechaInicio};Hasta;,${datos.fechaFin}`);
    lineas.push(
      `Ingresos Totales (COP);${datos.ingresosTotales};Comisiones a Pagar (COP);${datos.comisionesTotalesAPagar};Ganancia Neta Salon (COP);${datos.gananciaNetaSalon}`
    );
    lineas.push(
      `Total Citas Completadas;${datos.totalCitasCompletadas};Citas Canceladas por Retraso;${datos.totalCitasCanceladasPorRetraso}`
    );
    lineas.push('');

    // 2. Tabla Resumen por Estilista
    lineas.push(
      'RESUMEN DE LIQUIDACION POR ESTILISTA'
    );
    lineas.push(
      'ID Estilista;Especialista;Servicios Normales (45%);Servicios Promo (50%);Total Servicios;Total Facturado (COP);Comision a Pagar (COP);Ganancia Salon (COP)'
    );

    for (const liq of datos.liquidacionesPorEstilista) {
      lineas.push(
        [
          liq.estilistaId,
          this.escaparCsv(liq.nombre),
          liq.cantidadServiciosNormales,
          liq.cantidadServiciosPromo,
          liq.totalServiciosCompletados,
          liq.totalFacturado,
          liq.comisionAPagar,
          liq.gananciaSalon
        ].join(';')
      );
    }

    lineas.push('');

    // 3. Desglose detallado de citas completadas
    lineas.push('DETALLE DE CITAS COMPLETADAS EN EL PERIODO');
    lineas.push(
      'ID Cita;Fecha y Hora;Especialista;Clienta;Servicio;Modalidad;Porcentaje Comision;Valor Cobrado (COP);Comision Estilista (COP);Ganancia Salon (COP)'
    );

    for (const liq of datos.liquidacionesPorEstilista) {
      for (const det of liq.detallesCitas) {
        lineas.push(
          [
            det.citaId,
            this.formatearFechaHoraLegible(det.fechaHoraInicio),
            this.escaparCsv(liq.nombre),
            this.escaparCsv(det.nombreClienta),
            this.escaparCsv(det.nombreServicio),
            det.enPromocion ? 'Promocion' : 'Estandar',
            `${det.porcentajeComision}%`,
            det.valorFinal,
            det.comisionEstilista,
            det.gananciaSalon
          ].join(';')
        );
      }
    }

    const contenidoCsv = '\uFEFF' + lineas.join('\r\n');
    const blob = new Blob([contenidoCsv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.href = url;
    link.setAttribute(
      'download',
      `liquidacion_encantadas_${datos.fechaInicio}_a_${datos.fechaFin}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  formatearCOP(valor: number | null | undefined): string {
    return this.copFormatter.format(valor ?? 0).replace(/\s+/g, '');
  }

  formatearFechaHoraLegible(isoString: string): string {
    if (!isoString) return '';
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return isoString;

    return new Intl.DateTimeFormat('es-CO', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    }).format(date);
  }

  private consultarReporte(
    inicio: string,
    fin: string,
    estilistaId: number | null
  ): void {
    this.reporteApi
      .obtenerReporteFinanzas(inicio, fin, estilistaId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res: ReporteFinancieroResponse) => {
          this.backendConectado.set(true);
          if (res.liquidacionesPorEstilista.length === 1) {
            this.estilistasExpandidasIds.set(
              new Set([res.liquidacionesPorEstilista[0].estilistaId])
            );
          }
        },
        error: (err: HttpErrorResponse) => {
          if (err.status === 0) {
            this.backendConectado.set(false);
          }
        }
      });
  }

  private calcularRangoPorPeriodo(periodo: PeriodoReporte): {
    inicio: string;
    fin: string;
  } {
    const hoy = new Date();
    const fin = this.toIsoDate(hoy);

    switch (periodo) {
      case 'HOY':
        return { inicio: fin, fin };

      case 'SEMANA': {
        const inicioSemana = new Date(hoy);
        const diaSemana = hoy.getDay(); // 0 Dom .. 6 Sab
        const diffLunes = diaSemana === 0 ? -6 : 1 - diaSemana;
        inicioSemana.setDate(hoy.getDate() + diffLunes);
        return { inicio: this.toIsoDate(inicioSemana), fin };
      }

      case 'QUINCENA': {
        const diaMes = hoy.getDate();
        const inicioQuincena =
          diaMes <= 15
            ? new Date(hoy.getFullYear(), hoy.getMonth(), 1)
            : new Date(hoy.getFullYear(), hoy.getMonth(), 16);
        return { inicio: this.toIsoDate(inicioQuincena), fin };
      }

      case 'MES':
      case 'PERSONALIZADO': {
        const inicioMes = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
        return { inicio: this.toIsoDate(inicioMes), fin };
      }
    }
  }

  private toIsoDate(date: Date): string {
    const yyyy = date.getFullYear();
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    const dd = String(date.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }

  private escaparCsv(texto: string): string {
    const limpio = (texto ?? '').replace(/"/g, '""');
    return `"${limpio}"`;
  }

  private construirCitasMuestra(): CitaMuestraFinanza[] {
    const hoy = new Date();
    const hoyIso = this.toIsoDate(hoy);

    const ayer = new Date(hoy);
    ayer.setDate(hoy.getDate() - 1);
    const ayerIso = this.toIsoDate(ayer);

    const hace5Dias = new Date(hoy);
    hace5Dias.setDate(hoy.getDate() - 5);
    const hace5DiasIso = this.toIsoDate(hace5Dias);

    const inicioMesIso = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-02`;

    return [
      {
        citaId: 201,
        fecha: hoyIso,
        fechaHoraInicio: `${hoyIso}T09:30:00-05:00`,
        estilistaId: 1,
        nombreEstilista: 'Valentina Morales',
        avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
        nombreClienta: 'Lucía Fernández',
        nombreServicio: 'Pestañas Volumen Ruso',
        valorFinal: 130000,
        enPromocion: false,
        estado: 'COMPLETADA'
      },
      {
        citaId: 202,
        fecha: hoyIso,
        fechaHoraInicio: `${hoyIso}T11:30:00-05:00`,
        estilistaId: 1,
        nombreEstilista: 'Valentina Morales',
        avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
        nombreClienta: 'Daniela Ospina',
        nombreServicio: 'Mega-Volumen',
        valorFinal: 145000,
        enPromocion: true,
        estado: 'COMPLETADA'
      },
      {
        citaId: 203,
        fecha: hoyIso,
        fechaHoraInicio: `${hoyIso}T14:00:00-05:00`,
        estilistaId: 2,
        nombreEstilista: 'Camila Restrepo',
        avatarUrl: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=200&q=80',
        nombreClienta: 'Paula Andrea Gómez',
        nombreServicio: 'Acrílico Esculpido Talla 3',
        valorFinal: 130000,
        enPromocion: false,
        estado: 'COMPLETADA'
      },
      {
        citaId: 204,
        fecha: hoyIso,
        fechaHoraInicio: `${hoyIso}T16:30:00-05:00`,
        estilistaId: 2,
        nombreEstilista: 'Camila Restrepo',
        avatarUrl: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=200&q=80',
        nombreClienta: 'Valeria Castaño',
        nombreServicio: 'Semipermanentes - Manos',
        valorFinal: 45000,
        enPromocion: false,
        estado: 'CANCELADA_POR_RETRASO'
      },
      {
        citaId: 205,
        fecha: ayerIso,
        fechaHoraInicio: `${ayerIso}T10:00:00-05:00`,
        estilistaId: 3,
        nombreEstilista: 'Sofía Mendoza',
        avatarUrl: 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=200&q=80',
        nombreClienta: 'Carolina Jaramillo',
        nombreServicio: 'Micropigmentación de Cejas',
        valorFinal: 250000,
        enPromocion: true,
        estado: 'COMPLETADA'
      },
      {
        citaId: 206,
        fecha: hace5DiasIso,
        fechaHoraInicio: `${hace5DiasIso}T15:00:00-05:00`,
        estilistaId: 4,
        nombreEstilista: 'Mariana Duarte',
        avatarUrl: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=200&q=80',
        nombreClienta: 'Natalia Echeverri',
        nombreServicio: 'Tech Gel #3-4',
        valorFinal: 100000,
        enPromocion: false,
        estado: 'COMPLETADA'
      },
      {
        citaId: 207,
        fecha: inicioMesIso,
        fechaHoraInicio: `${inicioMesIso}T11:00:00-05:00`,
        estilistaId: 1,
        nombreEstilista: 'Valentina Morales',
        avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
        nombreClienta: 'Isabela Torres',
        nombreServicio: 'Efecto Aura',
        valorFinal: 125000,
        enPromocion: true,
        estado: 'COMPLETADA'
      }
    ];
  }
}
