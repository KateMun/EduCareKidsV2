import { describe, expect, it } from 'vitest';
import { BonoFamiliaService } from '../../src/core/services/BonoFamiliaService.ts';
import { CatalogoBonosService } from '../../src/core/services/CatalogoBonosService.ts';
import { P02BonoDebitEngine } from '../../src/core/services/P02BonoDebitEngine.ts';
import {
  ALERTA_SALDO_BAJO_EVENTO,
  LOW_BALANCE_THRESHOLD_HOURS,
  P03LowBalanceAlertEngine,
} from '../../src/core/services/P03LowBalanceAlertEngine.ts';
import { BonoFamiliaRepository } from '../../src/infrastructure/repositories/BonoFamiliaRepository.ts';
import { CatalogoBonoRepository } from '../../src/infrastructure/repositories/CatalogoBonoRepository.ts';
import { FamiliaRepository } from '../../src/infrastructure/repositories/FamiliaRepository.ts';
import { closeTestDatabase, createTestDatabase } from '../helpers/testDatabase.ts';

describe('Motor Autónomo P03 · Alerta saldo <= 2h y auditoría MNF02 (SUB-501-04 / ECK-75)', () => {
  it('no alerta si el saldo supera 2.0h y emite alerta + evento inmutable en auditoria_eventos si saldo <= 2.0h', () => {
    const db = createTestDatabase();
    try {
      const famRepo = new FamiliaRepository(db);
      const catRepo = new CatalogoBonoRepository(db);
      const bonoRepo = new BonoFamiliaRepository(db);
      const catService = new CatalogoBonosService(catRepo);
      const bonoService = new BonoFamiliaService(bonoRepo, catRepo, famRepo);
      const p02 = new P02BonoDebitEngine(db);
      const p03 = new P03LowBalanceAlertEngine(db);

      const familia = famRepo.create({
        nombre_titular: 'Sofía',
        apellidos_titular: 'Navarro',
        dni_nie: '45678901D',
        email: 'sofia.p03@example.com',
        telefono: '622333444',
        direccion_postal: 'Plaza España 3',
        codigo_postal: '46007',
        distancia_sede_km: 2.0,
      });
      const [bono5] = catService.asegurarCatalogoPorDefecto();
      const bono = bonoService.adquirirBono({
        id_familia: familia.id_familia!,
        id_catalogo_bono: bono5!.id_catalogo_bono!,
      });

      // Saldo 5.0h > 2.0h -> sin alerta
      const highCheck = p03.evaluarYAlertar(bono);
      expect(highCheck.alertaEmitida).toBe(false);
      expect(highCheck.eventoAuditoria).toBeNull();
      expect(p03.listarAlertasAuditoria(familia.id_familia!)).toHaveLength(0);

      // Situar en 3.5h, descontar 2.0h con P02 -> 1.5h <= 2.0h -> alerta P03 + auditoría
      bonoService.actualizarSaldo(bono.id_bono_familia!, { horas_restantes: 3.5 });
      const debit = p02.descontarHoras({
        id_familia: familia.id_familia!,
        id_bono_familia: bono.id_bono_familia!,
        duracion_horas: 2.0,
      });

      const alertResult = p03.evaluarYAlertar(debit.bonoActualizado);
      expect(alertResult.alertaEmitida).toBe(true);
      expect(alertResult.eventoAuditoria?.tipo_evento).toBe(ALERTA_SALDO_BAJO_EVENTO);
      expect(alertResult.notificacion?.umbral_horas).toBe(LOW_BALANCE_THRESHOLD_HOURS);
      expect(alertResult.notificacion?.saldo_remanente_horas).toBe(1.5);

      // Verificar flag actualizado en bonos_familias y persistencia en auditoria_eventos
      const bonoRefrescado = bonoService.obtenerPorId(bono.id_bono_familia!);
      expect(bonoRefrescado.alerta_saldo_bajo_emitida).toBe(1);
      const logs = p03.listarAlertasAuditoria(familia.id_familia!);
      expect(logs).toHaveLength(1);
      expect(JSON.parse(logs[0]!.detalles)).toMatchObject({
        id_familia: familia.id_familia!,
        saldo_restante_horas: 1.5,
      });
    } finally {
      closeTestDatabase(db);
    }
  });
});
