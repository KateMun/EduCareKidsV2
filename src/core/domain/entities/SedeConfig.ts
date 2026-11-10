/**
 * Entidad de dominio para la configuración operativa de la sede central (CRUD 15 / M07).
 */
export interface SedeConfig {
  id_sede?: number;
  nombre_sede: string;
  direccion: string;
  codigo_postal: string;
  ciudad: string;
  radio_max_km: number;
  margen_minutos: number;
  normativa_interna?: string | null;
  activo: number;
  creado_en?: string;
  actualizado_en?: string;
}

export type CreateSedeConfigDTO = {
  nombre_sede: string;
  direccion: string;
  codigo_postal?: string;
  ciudad?: string;
  radio_max_km?: number;
  margen_minutos?: number;
  normativa_interna?: string | null;
  activo?: number;
};

export type UpdateSedeConfigDTO = Partial<CreateSedeConfigDTO>;
