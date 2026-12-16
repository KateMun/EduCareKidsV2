export const TIPOS_BLOQUEO_VIAL_VALUES = [
  'PREVIO_20MIN',
  'POSTERIOR_20MIN',
  'INCIDENCIA_VIAL',
] as const;

export type TipoBloqueoVial = (typeof TIPOS_BLOQUEO_VIAL_VALUES)[number];

/**
 * Entidad de dominio para franjas técnicas de desplazamiento vial vinculadas a una cita (CRUD 10 / M04).
 */
export interface BloqueoVial {
  id_bloqueo?: number;
  id_cita: number;
  tipo_bloqueo: TipoBloqueoVial;
  fecha_bloqueo: string;
  hora_inicio: string;
  hora_fin: string;
  motivo: string;
  creado_en?: string;
}

export type CreateBloqueoVialDTO = {
  id_cita: number;
  tipo_bloqueo: TipoBloqueoVial;
  fecha_bloqueo: string;
  hora_inicio: string;
  hora_fin: string;
  motivo?: string;
};

export type UpdateBloqueoVialDTO = Partial<Omit<CreateBloqueoVialDTO, 'id_cita'>>;

export interface BloqueoVialFilterOptions {
  id_cita?: number;
  fecha_bloqueo?: string;
  fecha_desde?: string;
  fecha_hasta?: string;
  tipo_bloqueo?: TipoBloqueoVial | 'ALL';
}
