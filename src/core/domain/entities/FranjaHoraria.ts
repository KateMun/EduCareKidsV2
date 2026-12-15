export const TURNOS_FRANJA_VALUES = ['MANANA', 'TARDE', 'COMPLETO'] as const;

export type TurnoFranja = (typeof TURNOS_FRANJA_VALUES)[number];

/**
 * Entidad de dominio para turnos operativos de apertura y días laborables (CRUD 08 / M03).
 * dia_semana sigue estándar ISO 1 = Lunes .. 7 = Domingo.
 */
export interface FranjaHoraria {
  id_franja?: number;
  dia_semana: number;
  hora_inicio: string;
  hora_fin: string;
  turno: TurnoFranja;
  es_laborable: number;
  activo: number;
}

export type CreateFranjaHorariaDTO = {
  dia_semana: number;
  hora_inicio: string;
  hora_fin: string;
  turno: TurnoFranja;
  es_laborable?: number;
  activo?: number;
};

export type UpdateFranjaHorariaDTO = Partial<CreateFranjaHorariaDTO>;

export interface FranjaHorariaFilterOptions {
  dia_semana?: number;
  es_laborable?: 0 | 1 | 'all';
  activo?: number | 'all';
}

export const DEFAULT_FRANJAS_SEMANA: ReadonlyArray<CreateFranjaHorariaDTO> = [
  { dia_semana: 1, hora_inicio: '08:00', hora_fin: '20:00', turno: 'COMPLETO', es_laborable: 1, activo: 1 },
  { dia_semana: 2, hora_inicio: '08:00', hora_fin: '20:00', turno: 'COMPLETO', es_laborable: 1, activo: 1 },
  { dia_semana: 3, hora_inicio: '08:00', hora_fin: '20:00', turno: 'COMPLETO', es_laborable: 1, activo: 1 },
  { dia_semana: 4, hora_inicio: '08:00', hora_fin: '20:00', turno: 'COMPLETO', es_laborable: 1, activo: 1 },
  { dia_semana: 5, hora_inicio: '08:00', hora_fin: '20:00', turno: 'COMPLETO', es_laborable: 1, activo: 1 },
  { dia_semana: 6, hora_inicio: '09:00', hora_fin: '14:00', turno: 'MANANA', es_laborable: 1, activo: 1 },
  { dia_semana: 7, hora_inicio: '00:00', hora_fin: '23:59', turno: 'COMPLETO', es_laborable: 0, activo: 1 },
];
