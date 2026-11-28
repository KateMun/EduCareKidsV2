/**
 * Entidad de dominio para reglas paramétricas de recargo por franja de edad (CRUD 05 / M02).
 */
export interface TarifaEdad {
  id_tarifa?: number;
  id_servicio: number;
  rango_edad_min_meses: number;
  rango_edad_max_meses: number;
  etiqueta_rango: string;
  porcentaje_recargo: number;
  activo: number;
  creado_en?: string;
}

export type CreateTarifaEdadDTO = {
  id_servicio: number;
  rango_edad_min_meses: number;
  rango_edad_max_meses: number;
  etiqueta_rango: string;
  porcentaje_recargo: number;
  activo?: number;
};

export type UpdateTarifaEdadDTO = Partial<Omit<CreateTarifaEdadDTO, 'id_servicio'>>;

export interface TarifaEdadFilterOptions {
  id_servicio?: number;
  activo?: number | 'all';
}

export const DEFAULT_TARIFAS_EDAD_TRAMOS: ReadonlyArray<
  Omit<CreateTarifaEdadDTO, 'id_servicio'>
> = [
  {
    rango_edad_min_meses: 0,
    rango_edad_max_meses: 24,
    etiqueta_rango: 'Lactante (0-2 años) · Alta dependencia y cuidados',
    porcentaje_recargo: 30.0,
    activo: 1,
  },
  {
    rango_edad_min_meses: 25,
    rango_edad_max_meses: 60,
    etiqueta_rango: 'Infantil (3-5 años) · Atención temprana e iniciación pedagógica',
    porcentaje_recargo: 15.0,
    activo: 1,
  },
  {
    rango_edad_min_meses: 61,
    rango_edad_max_meses: 216,
    etiqueta_rango: 'Escolar (>5 años) · Tarifa estándar',
    porcentaje_recargo: 0.0,
    activo: 1,
  },
];
