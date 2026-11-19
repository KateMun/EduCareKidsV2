/**
 * Entidad de dominio para los titulares familiares (CRUD 01 / M01).
 */
export interface Familia {
  id_familia?: number;
  nombre_titular: string;
  apellidos_titular: string;
  dni_nie: string;
  email: string;
  telefono: string;
  direccion_postal: string;
  codigo_postal: string;
  ciudad: string;
  distancia_sede_km: number;
  activo: number;
  creado_en?: string;
  actualizado_en?: string;
}

export type CreateFamiliaDTO = {
  nombre_titular: string;
  apellidos_titular: string;
  dni_nie: string;
  email: string;
  telefono: string;
  direccion_postal: string;
  codigo_postal: string;
  ciudad?: string;
  distancia_sede_km: number;
  activo?: number;
};

export type UpdateFamiliaDTO = Partial<CreateFamiliaDTO>;

export interface FamiliaFilterOptions {
  activo?: number | 'all';
  query?: string;
  limit?: number;
  offset?: number;
}

export interface MenorResumen {
  id_menor: number;
  id_familia: number;
  nombre: string;
  apellidos: string;
  fecha_nacimiento: string;
  observaciones?: string | null;
  activo: number;
}
