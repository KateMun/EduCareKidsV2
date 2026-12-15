export const MAX_ZONA_DESPLAZAMIENTO_KM = 25.0;

/**
 * Entidad de dominio para tramos kilométricos de desplazamiento y suplementos (CRUD 09 / M04).
 */
export interface ZonaDesplazamiento {
  id_zona?: number;
  nombre_zona: string;
  distancia_min_km: number;
  distancia_max_km: number;
  suplemento_desplazamiento: number;
  tiempo_estimado_minutos: number;
  activo: number;
}

export type CreateZonaDesplazamientoDTO = {
  nombre_zona: string;
  distancia_min_km: number;
  distancia_max_km: number;
  suplemento_desplazamiento: number;
  tiempo_estimado_minutos?: number;
  activo?: number;
};

export type UpdateZonaDesplazamientoDTO = Partial<CreateZonaDesplazamientoDTO>;

export interface ZonaDesplazamientoFilterOptions {
  activo?: number | 'all';
}

export const DEFAULT_ZONAS_DESPLAZAMIENTO: ReadonlyArray<CreateZonaDesplazamientoDTO> = [
  {
    nombre_zona: 'Tramo 1 · Zona Urbana Cercana (0 - 5 km)',
    distancia_min_km: 0,
    distancia_max_km: 5,
    suplemento_desplazamiento: 0.0,
    tiempo_estimado_minutos: 10,
    activo: 1,
  },
  {
    nombre_zona: 'Tramo 2 · Área Metropolitana Media (5.01 - 15 km)',
    distancia_min_km: 5.01,
    distancia_max_km: 15,
    suplemento_desplazamiento: 5.0,
    tiempo_estimado_minutos: 20,
    activo: 1,
  },
  {
    nombre_zona: 'Tramo 3 · Corona Periférica Máxima (15.01 - 25 km)',
    distancia_min_km: 15.01,
    distancia_max_km: 25,
    suplemento_desplazamiento: 10.0,
    tiempo_estimado_minutos: 25,
    activo: 1,
  },
];
