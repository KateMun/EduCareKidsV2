import type { ChildAgeResult } from '../../services/ageCalculator.ts';

/**
 * Entidad de dominio para menores / hijos vinculados a una familia (CRUD 02 / M01).
 */
export interface Menor {
  id_menor?: number;
  id_familia: number;
  nombre: string;
  apellidos: string;
  fecha_nacimiento: string;
  observaciones: string | null;
  activo: number;
  creado_en?: string;
  actualizado_en?: string;
}

export interface MenorConEdad extends Menor {
  edad: ChildAgeResult;
}

export type CreateMenorDTO = {
  id_familia: number;
  nombre: string;
  apellidos: string;
  fecha_nacimiento: string;
  observaciones?: string | null;
  activo?: number;
};

export type UpdateMenorDTO = Partial<CreateMenorDTO>;

export interface MenorFilterOptions {
  id_familia?: number;
  activo?: number | 'all';
  query?: string;
  limit?: number;
  offset?: number;
}
