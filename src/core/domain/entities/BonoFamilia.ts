export const ESTADOS_BONO_FAMILIA = ['ACTIVO', 'AGOTADO', 'CADUCADO'] as const;
export type EstadoBonoFamilia = (typeof ESTADOS_BONO_FAMILIA)[number];

/**
 * Redondea horas a 2 decimales evitando errores de coma flotante (ej. 3.5 - 2.0 = 1.5).
 */
export function roundHours(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Entidad de dominio para el monedero de bonos prepago por familia (CRUD 12 / M05).
 */
export interface BonoFamilia {
  id_bono_familia?: number;
  id_familia: number;
  id_catalogo_bono: number;
  horas_iniciales: number;
  horas_restantes: number;
  fecha_compra?: string;
  fecha_caducidad: string; // YYYY-MM-DD
  estado_bono: EstadoBonoFamilia;
  alerta_saldo_bajo_emitida: number;
  creado_en?: string;
  actualizado_en?: string;
}

export type CreateBonoFamiliaDTO = {
  id_familia: number;
  id_catalogo_bono: number;
  horas_iniciales: number;
  horas_restantes?: number;
  fecha_compra?: string;
  fecha_caducidad: string;
  estado_bono?: EstadoBonoFamilia;
  alerta_saldo_bajo_emitida?: number;
};

export type UpdateBonoFamiliaDTO = Partial<
  Pick<
    BonoFamilia,
    'horas_restantes' | 'fecha_caducidad' | 'estado_bono' | 'alerta_saldo_bajo_emitida'
  >
>;

export interface BonoFamiliaFilterOptions {
  id_familia?: number;
  estado_bono?: EstadoBonoFamilia | 'all';
}
