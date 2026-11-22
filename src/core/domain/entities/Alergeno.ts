export const GRAVEDAD_ALERGENO_VALUES = [
  'LEVE',
  'MODERADA',
  'GRAVE',
  'ANAFILACTICA',
] as const;

export type GravedadAlergeno = (typeof GRAVEDAD_ALERGENO_VALUES)[number];

export const ALERGENOS_CATALOGO_COMUN = [
  'Gluten',
  'Lácteos / APLV',
  'Huevo',
  'Frutos secos',
  'Cacahuete',
  'Pescado',
  'Marisco',
  'Soja',
  'Asma / Respiratorio',
  'Picaduras',
] as const;

/**
 * Entidad de dominio para registros clínicos de alergias/intolerancias por menor (CRUD 03 / M01).
 */
export interface AlergenoMenor {
  id_alergeno?: number;
  id_menor: number;
  tipo_alergeno: string;
  gravedad: GravedadAlergeno;
  pauta_medica: string;
  medicacion_urgencia: string | null;
  activo: number;
  creado_en?: string;
  actualizado_en?: string;
}

export type CreateAlergenoDTO = {
  id_menor: number;
  tipo_alergeno: string;
  gravedad: GravedadAlergeno;
  pauta_medica: string;
  medicacion_urgencia?: string | null;
  activo?: number;
};

export type UpdateAlergenoDTO = Partial<Omit<CreateAlergenoDTO, 'id_menor'>>;

export interface AlergenoFilterOptions {
  id_menor?: number;
  gravedad?: GravedadAlergeno;
  activo?: number | 'all';
}
