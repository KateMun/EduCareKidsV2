export const ESTADOS_CITA_VALUES = [
  'PENDIENTE',
  'CONFIRMADA',
  'EN_CURSO',
  'FINALIZADA',
  'CANCELADA',
] as const;

export type EstadoCita = (typeof ESTADOS_CITA_VALUES)[number];

/** Estados que bloquean un casillero en la agenda (CANCELADA libera disponibilidad). */
export const ESTADOS_CITA_OCUPANTES: ReadonlyArray<EstadoCita> = [
  'PENDIENTE',
  'CONFIRMADA',
  'EN_CURSO',
];

/**
 * Entidad de dominio para reservas y citas operativas (CRUD 07 / M03).
 */
export interface Cita {
  id_cita?: number;
  id_familia: number;
  id_menor: number;
  id_servicio: number;
  id_franja: number | null;
  id_materia: number | null;
  id_zona: number | null;
  fecha_cita: string;
  hora_inicio: string;
  hora_fin: string;
  estado_cita: EstadoCita;
  es_domicilio: number;
  direccion_servicio: string | null;
  enlace_reunion: string | null;
  precio_calculado: number;
  observaciones: string | null;
  creado_en?: string;
  actualizado_en?: string;
}

export type CreateCitaDTO = {
  id_familia: number;
  id_menor: number;
  id_servicio: number;
  id_franja?: number | null;
  id_materia?: number | null;
  id_zona?: number | null;
  fecha_cita: string;
  hora_inicio: string;
  hora_fin: string;
  estado_cita?: EstadoCita;
  es_domicilio?: number;
  direccion_servicio?: string | null;
  enlace_reunion?: string | null;
  precio_calculado?: number;
  observaciones?: string | null;
};

export type UpdateCitaDTO = Partial<CreateCitaDTO>;

export interface CitaFilterOptions {
  id_familia?: number;
  id_menor?: number;
  id_servicio?: number;
  fecha_cita?: string;
  fecha_desde?: string;
  fecha_hasta?: string;
  estado_cita?: EstadoCita | 'ALL';
  incluir_canceladas?: boolean;
  limit?: number;
  offset?: number;
}
