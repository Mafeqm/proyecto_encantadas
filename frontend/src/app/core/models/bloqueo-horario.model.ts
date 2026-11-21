export interface BloqueoHorario {
  id: number;
  estilistaId: number;
  nombreEstilista?: string;
  fecha: string;       // YYYY-MM-DD
  horaInicio: string;  // HH:mm o ISO-8601 OffsetDateTime
  horaFin: string;     // HH:mm o ISO-8601 OffsetDateTime
  motivo: string;
}

export type CrearBloqueoHorarioRequest = Omit<BloqueoHorario, 'id'>;
