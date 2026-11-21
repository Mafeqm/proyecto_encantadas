export type EstadoCitaCodigo =
  | 'PENDIENTE'
  | 'CONFIRMADA'
  | 'COMPLETADA'
  | 'CANCELADA_POR_RETRASO';

export type EstadoCita =
  | 'Pendiente'
  | 'Confirmada'
  | 'Completada'
  | 'Cancelada_por_retraso';

/**
 * Payload estandarizado para creación de cita y reserva pública sin fricción
 */
export interface CitaRequest {
  clientaId?: number;
  nombreClienta: string;
  telefonoClienta: string;
  estilistaId: number | null;
  servicioId: number;
  fecha: string;       // YYYY-MM-DD
  horaInicio: string;  // HH:mm (límite última cita: '18:30') o ISO-8601
  observaciones?: string;
}

/**
 * Respuesta de cita alineada con las reglas de negocio de Encantadas
 */
export interface CitaResponse {
  id: number;
  clientaId: number;
  nombreClienta: string;
  telefonoClienta: string;
  estilistaId: number;
  nombreEstilista: string;
  servicioId: number;
  nombreServicio: string;
  duracionMinutos: number;
  precioBase: number;
  fecha: string;              // YYYY-MM-DD
  horaInicio: string;         // HH:mm o ISO-8601
  horaFin: string;            // HH:mm o ISO-8601
  estado: EstadoCitaCodigo;
  observaciones?: string;
  valorFinal: number | null;
  enPromocion: boolean;
  comisionEstilista: number | null;
  gananciaSalon?: number | null;
}

export interface FranjaDisponible {
  horaInicio: string; // HH:mm (ej. '09:00', ..., hasta máximo '18:30')
  horaFin: string;    // HH:mm calculado según duracionMinutos del servicio
  disponible: boolean;
}

export interface CompletarCitaRequest {
  valorFinal: number;
  enPromocion: boolean;
}

// ============================================================================
// DTOs de compatibilidad directa con CitaController.java y componentes actuales
// ============================================================================

export interface CitaRequestDTO {
  idClienta: number;
  idEstilista: number;
  idServicio: number;
  fechaHoraInicio: string; // ISO-8601 OffsetDateTime
  observaciones?: string;
}

export interface CompletarCitaDTO {
  valorFinalCobrado: number;
  esPromocion: boolean;
}

export interface CitaResponseDTO {
  idCita: number;
  idClienta: number;
  nombreClienta: string;
  numeroWhatsapp: string;
  idEstilista: number;
  nombreEstilista: string;
  idServicio: number;
  nombreServicio: string;
  duracionMinutos: number;
  precioBaseServicio: number;
  fechaHoraInicio: string;
  fechaHoraFin: string;
  estado: EstadoCita;
  observaciones?: string;
  valorFinalCobrado?: number | null;
  esPromocion?: boolean | null;
  gananciaEstilista?: number | null;
  gananciaSalon?: number | null;
}
