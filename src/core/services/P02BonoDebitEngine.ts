import { DatabaseSync } from 'node:sqlite';
import { roundHours, type BonoFamilia } from '../domain/entities/BonoFamilia.ts';
import { DatabaseConnection } from '../../infrastructure/database/connection.ts';
import { BonoFamiliaRepository } from '../../infrastructure/repositories/BonoFamiliaRepository.ts';

export const INSUFFICIENT_BONO_BALANCE_ERROR = 'INSUFFICIENT_BONO_BALANCE_ERROR';

export class InsufficientBonoBalanceError extends Error {
  public readonly code = INSUFFICIENT_BONO_BALANCE_ERROR;
  public readonly saldoActual: number;
  public readonly horasSolicitadas: number;

  constructor(saldoActual: number, horasSolicitadas: number) {
    super(
      `${INSUFFICIENT_BONO_BALANCE_ERROR}: Saldo insuficiente en el bono (${saldoActual} h disponibles frente a ${horasSolicitadas} h solicitadas)`
    );
    this.name = 'InsufficientBonoBalanceError';
    this.saldoActual = saldoActual;
    this.horasSolicitadas = horasSolicitadas;
  }
}

export class BonoDebitValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BonoDebitValidationError';
  }
}

export interface P02DebitRequest {
  id_familia: number;
  duracion_horas: number;
  id_bono_familia?: number;
  id_cita?: number;
}

export interface P02DebitResult {
  bonoActualizado: BonoFamilia;
  saldoAnterior: number;
  horasDescontadas: number;
  saldoNuevo: number;
}

/**
 * Motor Autónomo P02: Deducción transaccional ACID de horas de un bono prepago
 * al confirmarse una reserva con método de pago BONO_PREPAGO.
 */
export class P02BonoDebitEngine {
  private readonly db: DatabaseSync;
  private readonly bonoRepo: BonoFamiliaRepository;

  constructor(db?: DatabaseSync) {
    this.db = db ?? DatabaseConnection.getInstance();
    this.bonoRepo = new BonoFamiliaRepository(this.db);
  }

  public descontarHoras(
    input: P02DebitRequest,
    afterUpdateHook?: (result: P02DebitResult) => void
  ): P02DebitResult {
    const duracion = roundHours(input.duracion_horas);
    if (!Number.isFinite(duracion) || duracion <= 0) {
      throw new BonoDebitValidationError('La duración en horas a descontar debe ser mayor que 0');
    }

    this.db.exec('BEGIN IMMEDIATE;');
    try {
      const bono = this.resolveTargetBono(input);
      if (!bono || !bono.id_bono_familia) {
        throw new InsufficientBonoBalanceError(0, duracion);
      }

      if (bono.estado_bono !== 'ACTIVO') {
        throw new BonoDebitValidationError(
          `El bono ${bono.id_bono_familia} no está activo (estado: ${bono.estado_bono})`
        );
      }

      if (bono.horas_restantes < duracion) {
        throw new InsufficientBonoBalanceError(bono.horas_restantes, duracion);
      }

      const saldoAnterior = roundHours(bono.horas_restantes);
      const saldoNuevo = roundHours(saldoAnterior - duracion);
      const estadoNuevo = saldoNuevo === 0 ? 'AGOTADO' : 'ACTIVO';

      const bonoActualizado = this.bonoRepo.update(bono.id_bono_familia, {
        horas_restantes: saldoNuevo,
        estado_bono: estadoNuevo,
      });

      const result: P02DebitResult = {
        bonoActualizado,
        saldoAnterior,
        horasDescontadas: duracion,
        saldoNuevo,
      };

      if (afterUpdateHook) {
        afterUpdateHook(result);
      }

      this.db.exec('COMMIT;');
      return result;
    } catch (error) {
      this.db.exec('ROLLBACK;');
      throw error;
    }
  }

  private resolveTargetBono(input: P02DebitRequest): BonoFamilia | null {
    if (input.id_bono_familia !== undefined) {
      const specific = this.bonoRepo.findById(input.id_bono_familia);
      if (!specific || specific.id_familia !== input.id_familia) {
        return null;
      }
      return specific;
    }

    const activos = this.bonoRepo.findActiveByFamilia(input.id_familia);
    return activos.find((b) => b.horas_restantes >= input.duracion_horas) ?? activos[0] ?? null;
  }
}
