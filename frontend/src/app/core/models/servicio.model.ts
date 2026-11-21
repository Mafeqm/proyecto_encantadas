export type CategoriaServicio = 'Uñas' | 'Cejas y Rostro' | 'Pestañas';

export type TipoAplicacion = 'Inicial' | 'Retoque' | 'Único';

export interface Servicio {
  id: number;
  categoria: CategoriaServicio;
  nombreServicio: string;
  tipoAplicacion: TipoAplicacion;
  precio: number;
  duracionMinutos: number;
  activo?: boolean;
}

export type ServiciosPorCategoria = Record<CategoriaServicio, Servicio[]>;
