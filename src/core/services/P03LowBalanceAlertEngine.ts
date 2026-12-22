import { DatabaseSync } from 'node:sqlite';
import { roundHours, type BonoFamilia } from '../domain/entities/BonoFamilia.ts';
import { DatabaseConnection } from '../../infrastructure/database/connection.ts';
import { BonoFamiliaRepository } from '../../infrastructure/repositories/BonoFamiliaRepository.ts';

export const LOW_BALANCE_THRESHOLD_HOURS = 2.0;
export const ALERTA_SALDO_BAJO_EVENTO = 'ALERTA_SALDO_BAJO_BONO';

export interface AuditoriaEventoRecord {
  id_log: number;
  tipo_evento: string;
  id_usuario: string | null;
  rol: string | null;
  ip_origen: string | null;
  detalles: string;
  fecha_evento: string;
}

export interface LowBalanceAlertNotification {
  id_familia: number;
  id_bono_familia: number;
  saldo_remanente_horas: number;
  umbral_horas: number;
  asunto: string;
  mensaje: string;
  canal: 'EMAIL_SIMULADO_Y_UI';
}

export interface P03EvaluationResult {
  alertaEmitida: boolean;
  eventoAuditoria: AuditoriaEventoRecord | null;
  notificacion: LowBalanceAlertNotification | null;
}

/**
 * Motor Autónomo P03: Evalúa si el saldo restante de un bono familiar es <= 2.0 h,
 * inserta un evento inmutable en `auditoria_eventos` (MNF02) y genera la notificación simulada.
 */
export class P03LowBalanceAlertEngine {
  private readonly db: DatabaseSync;
  private readonly bonoRepo: BonoFamiliaRepository;

  constructor(db?: DatabaseSync) {
    this.db = db ?? DatabaseConnection.getInstance();
    this.bonoRepo = new BonoFamiliaRepository(this.db);
  }

  public evaluarYAlertar(bono: BonoFamilia, idUsuario?: string): P03EvaluationResult {
    const saldo = roundHours(bono.horas_restantes);
    if (!bono.id_bono_familia) {
      throw new Error('El bono familiar debe estar persistido antes de evaluar P03');
    }

    if (saldo > LOW_BALANCE_THRESHOLD_HOURS) {
      return {
        alertaEmitida: false,
        eventoAuditoria: null,
        notificacion: null,
      };
    }

    const detalles = JSON.stringify({
      id_familia: bono.id_familia,
      id_bono_familia: bono.id_bono_familia,
      saldo_restante_horas: saldo,
      umbral_horas: LOW_BALANCE_THRESHOLD_HOURS,
      estado_bono: bono.estado_bono,
    });

    const insertResult = this.db
      .prepare(
        `INSERT INTO auditoria_eventos (tipo_evento, id_usuario, rol, ip_origen, detalles)
         VALUES (?, ?, ?, ?, ?)`
      )
      .run(
        ALERTA_SALDO_BAJO_EVENTO,
        idUsuario ?? `familia:${bono.id_familia}`,
        'SISTEMA_P03',
        'internal://p03-low-balance-engine',
        detalles
      );

    this.bonoRepo.update(bono.id_bono_familia, {
      alerta_saldo_bajo_emitida: 1,
    });

    const eventoAuditoria = this.db
      .prepare('SELECT * FROM auditoria_eventos WHERE id_log = ?')
      .get(Number(insertResult.lastInsertRowid)) as unknown as AuditoriaEventoRecord;

    const notificacion: LowBalanceAlertNotification = {
      id_familia: bono.id_familia,
      id_bono_familia: bono.id_bono_familia,
      saldo_remanente_horas: saldo,
      umbral_horas: LOW_BALANCE_THRESHOLD_HOURS,
      asunto: `Aviso preventivo: saldo bajo en su bono (${saldo} h restantes)`,
      mensaje: `Su bono #${bono.id_bono_familia} dispone de ${saldo} h restantes (umbral crítico <= ${LOW_BALANCE_THRESHOLD_HOURS} h). Recomendamos recargar un paquete de 5h, 10h o 20h.`,
      canal: 'EMAIL_SIMULADO_Y_UI',
    };

    return {
      alertaEmitida: true,
      eventoAuditoria,
      notificacion,
    };
  }

  public listarAlertasAuditoria(idFamilia?: number): AuditoriaEventoRecord[] {
    const rows = this.db
      .prepare(
        `SELECT * FROM auditoria_eventos
         WHERE tipo_evento = ?
         ORDER BY id_log DESC`
      )
      .all(ALERTA_SALDO_BAJO_EVENTO) as unknown as AuditoriaEventoRecord[];

    if (idFamilia === undefined) {
      return rows;
    }

    return rows.filter((row) => {
      try {
        const parsed = JSON.parse(row.detalles) as { id_familia?: number };
        return parsed.id_familia === idFamilia;
      } catch {
        return false;
      }
    });
  }
}
