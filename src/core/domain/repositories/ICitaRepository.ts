import type {
  Cita,
  CitaFilterOptions,
  CreateCitaDTO,
  UpdateCitaDTO,
} from '../entities/Cita.ts';

/**
 * Puerto de repositorio para la tabla `citas` (CRUD 07 / M03).
 */
export interface ICitaRepository {
  create(data: CreateCitaDTO): Cita;
  findById(id: number): Cita | null;
  findAll(options?: CitaFilterOptions): Cita[];
  count(options?: Omit<CitaFilterOptions, 'limit' | 'offset'>): number;
  countOverlappingSlots(
    fechaCita: string,
    horaInicio: string,
    horaFin: string,
    excludeIdCita?: number
  ): number;
  update(id: number, data: UpdateCitaDTO): Cita;
  softCancel(id: number): boolean;
}
