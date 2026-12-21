import {
  ESTADOS_BONO_FAMILIA,
  roundHours,
  type BonoFamilia,
  type BonoFamiliaFilterOptions,
  type UpdateBonoFamiliaDTO,
} from '../domain/entities/BonoFamilia.ts';
import type { IBonoFamiliaRepository } from '../domain/repositories/IBonoFamiliaRepository.ts';
import type { ICatalogoBonoRepository } from '../domain/repositories/ICatalogoBonoRepository.ts';
import type { IFamiliaRepository } from '../domain/repositories/IFamiliaRepository.ts';

export class BonoFamiliaValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BonoFamiliaValidationError';
  }
}

export class BonoFamiliaNotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BonoFamiliaNotFoundError';
  }
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function addDaysIso(baseDate: Date, days: number): string {
  const copy = new Date(Date.UTC(baseDate.getUTCFullYear(), baseDate.getUTCMonth(), baseDate.getUTCDate()));
  copy.setUTCDate(copy.getUTCDate() + days);
  return copy.toISOString().slice(0, 10);
}

export interface AdquirirBonoInput {
  id_familia: number;
  id_catalogo_bono: number;
  fecha_referencia?: Date | string;
}

/**
 * Servicio de negocio CRUD 12 para el monedero familiar de bonos prepago (M05).
 */
export class BonoFamiliaService {
  private readonly bonoRepo: IBonoFamiliaRepository;
  private readonly catalogoRepo: ICatalogoBonoRepository;
  private readonly familiaRepo: IFamiliaRepository;

  constructor(
    bonoRepo: IBonoFamiliaRepository,
    catalogoRepo: ICatalogoBonoRepository,
    familiaRepo: IFamiliaRepository
  ) {
    this.bonoRepo = bonoRepo;
    this.catalogoRepo = catalogoRepo;
    this.familiaRepo = familiaRepo;
  }

  public adquirirBono(input: AdquirirBonoInput): BonoFamilia {
    const familia = this.familiaRepo.findById(input.id_familia);
    if (!familia) {
      throw new BonoFamiliaNotFoundError(`No existe ninguna familia con ID ${input.id_familia}`);
    }
    if (familia.activo !== 1) {
      throw new BonoFamiliaValidationError(`La familia con ID ${input.id_familia} está inactiva`);
    }

    const paquete = this.catalogoRepo.findById(input.id_catalogo_bono);
    if (!paquete) {
      throw new BonoFamiliaNotFoundError(
        `No existe ningún bono comercial con ID ${input.id_catalogo_bono}`
      );
    }
    if (paquete.activo !== 1) {
      throw new BonoFamiliaValidationError(
        `El bono comercial "${paquete.nombre_bono}" está descatalogado`
      );
    }

    const baseDate =
      input.fecha_referencia !== undefined ? new Date(input.fecha_referencia) : new Date();
    if (Number.isNaN(baseDate.getTime())) {
      throw new BonoFamiliaValidationError('La fecha de referencia no es válida');
    }

    const fechaCaducidad = addDaysIso(baseDate, paquete.dias_validez);
    return this.bonoRepo.create({
      id_familia: input.id_familia,
      id_catalogo_bono: input.id_catalogo_bono,
      horas_iniciales: paquete.horas_totales,
      horas_restantes: paquete.horas_totales,
      fecha_caducidad: fechaCaducidad,
      estado_bono: 'ACTIVO',
      alerta_saldo_bajo_emitida: 0,
    });
  }

  public obtenerPorId(id: number): BonoFamilia {
    const bono = this.bonoRepo.findById(id);
    if (!bono) {
      throw new BonoFamiliaNotFoundError(`No existe ningún bono familiar con ID ${id}`);
    }
    return bono;
  }

  public listarBonos(options: BonoFamiliaFilterOptions = {}): BonoFamilia[] {
    return this.bonoRepo.findAll(options);
  }

  public consultarSaldoDisponible(idFamilia: number): number {
    const activos = this.bonoRepo.findActiveByFamilia(idFamilia);
    return roundHours(activos.reduce((acc, b) => acc + b.horas_restantes, 0));
  }

  public actualizarSaldo(id: number, data: UpdateBonoFamiliaDTO): BonoFamilia {
    const existing = this.obtenerPorId(id);

    if (data.horas_restantes !== undefined) {
      if (!Number.isFinite(data.horas_restantes) || data.horas_restantes < 0) {
        throw new BonoFamiliaValidationError(
          'El saldo de horas restantes no puede ser negativo'
        );
      }
    }

    if (data.fecha_caducidad !== undefined && !ISO_DATE_RE.test(data.fecha_caducidad)) {
      throw new BonoFamiliaValidationError(
        'La fecha de caducidad debe tener formato ISO YYYY-MM-DD'
      );
    }

    if (data.estado_bono !== undefined && !ESTADOS_BONO_FAMILIA.includes(data.estado_bono)) {
      throw new BonoFamiliaValidationError(`Estado de bono inválido: ${data.estado_bono}`);
    }

    const nextHoras =
      data.horas_restantes !== undefined
        ? roundHours(data.horas_restantes)
        : existing.horas_restantes;
    const nextEstado =
      data.estado_bono ??
      (nextHoras === 0 && existing.estado_bono === 'ACTIVO' ? 'AGOTADO' : existing.estado_bono);

    return this.bonoRepo.update(id, {
      ...data,
      horas_restantes: nextHoras,
      estado_bono: nextEstado,
    });
  }

  public caducarBono(id: number): boolean {
    this.obtenerPorId(id);
    return this.bonoRepo.markExpired(id);
  }
}
