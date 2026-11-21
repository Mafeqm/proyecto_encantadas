export type PeriodoReporte =
  | 'HOY'
  | 'SEMANA'
  | 'QUINCENA'
  | 'MES'
  | 'PERSONALIZADO';

export interface DetalleCitaFinanza {
  citaId: number;
  fechaHoraInicio: string; // ISO-8601 OffsetDateTime
  nombreClienta: string;
  nombreServicio: string;
  valorFinal: number;
  enPromocion: boolean;
  porcentajeComision: 45 | 50;
  comisionEstilista: number;
  gananciaSalon: number;
}

export interface LiquidacionEstilista {
  estilistaId: number;
  nombre: string;
  avatarUrl: string;
  cantidadServiciosNormales: number;
  cantidadServiciosPromo: number;
  totalServiciosCompletados: number;
  totalFacturado: number;
  comisionAPagar: number;
  gananciaSalon: number;
  detallesCitas: DetalleCitaFinanza[];
}

export interface ReporteFinancieroResponse {
  fechaInicio: string; // YYYY-MM-DD
  fechaFin: string;    // YYYY-MM-DD
  ingresosTotales: number;
  comisionesTotalesAPagar: number;
  gananciaNetaSalon: number;
  totalCitasCompletadas: number;
  totalCitasCanceladasPorRetraso: number;
  liquidacionesPorEstilista: LiquidacionEstilista[];
}
