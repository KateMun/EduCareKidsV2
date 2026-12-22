import { describe, expect, it } from 'vitest';
import { BonoFamiliaService } from '../../src/core/services/BonoFamiliaService.ts';
import { CatalogoBonosService } from '../../src/core/services/CatalogoBonosService.ts';
import {
  INSUFFICIENT_BONO_BALANCE_ERROR,
  InsufficientBonoBalanceError,
  P02BonoDebitEngine,
} from '../../src/core/services/P02BonoDebitEngine.ts';
import { BonoFamiliaRepository } from '../../src/infrastructure/repositories/BonoFamiliaRepository.ts';
import { CatalogoBonoRepository } from '../../src/infrastructure/repositories/CatalogoBonoRepository.ts';
import { FamiliaRepository } from '../../src/infrastructure/repositories/FamiliaRepository.ts';
import { closeTestDatabase, createTestDatabase } from '../helpers/testDatabase.ts';

describe('Motor Autónomo P02 · Débito transaccional de bonos (SUB-501-03 / ECK-74)', () => {
  it('descuenta exactamente 2.0h sobre 3.5h dejando 1.5h y revierte con ROLLBACK ante fallo', () => {
    const db = createTestDatabase();
    try {
      const famRepo = new FamiliaRepository(db);
      const catRepo = new CatalogoBonoRepository(db);
      const bonoRepo = new BonoFamiliaRepository(db);
      const catService = new CatalogoBonosService(catRepo);
      const bonoService = new BonoFamiliaService(bonoRepo, catRepo, famRepo);
      const p02 = new P02BonoDebitEngine(db);

      const familia = famRepo.create({
        nombre_titular: 'Elena',
        apellidos_titular: 'Martín',
        dni_nie: '34567890C',
        email: 'elena.p02@example.com',
        telefono: '611222333',
        direccion_postal: 'Calle Colón 15',
        codigo_postal: '46004',
        distancia_sede_km: 3.2,
      });
      const [bono5] = catService.asegurarCatalogoPorDefecto();
      const bono = bonoService.adquirirBono({
        id_familia: familia.id_familia!,
        id_catalogo_bono: bono5!.id_catalogo_bono!,
      });
      bonoService.actualizarSaldo(bono.id_bono_familia!, { horas_restantes: 3.5 });

      // Simular fallo posterior -> ROLLBACK completo
      expect(() =>
        p02.descontarHoras(
          { id_familia: familia.id_familia!, id_bono_familia: bono.id_bono_familia!, duracion_horas: 2.0 },
          () => {
            throw new Error('FALLO_SIMULADO_RESERVA');
          }
        )
      ).toThrow('FALLO_SIMULADO_RESERVA');
      expect(bonoService.obtenerPorId(bono.id_bono_familia!).horas_restantes).toBe(3.5);

      // Ejecución exitosa -> 3.5 - 2.0 = 1.5
      const result = p02.descontarHoras({
        id_familia: familia.id_familia!,
        id_bono_familia: bono.id_bono_familia!,
        duracion_horas: 2.0,
      });
      expect(result.saldoAnterior).toBe(3.5);
      expect(result.horasDescontadas).toBe(2.0);
      expect(result.saldoNuevo).toBe(1.5);
      expect(result.bonoActualizado.estado_bono).toBe('ACTIVO');

      // Rechazo por saldo insuficiente (solicita 2.0h con 1.5h restantes)
      try {
        p02.descontarHoras({
          id_familia: familia.id_familia!,
          id_bono_familia: bono.id_bono_familia!,
          duracion_horas: 2.0,
        });
        expect.fail('Debía lanzar InsufficientBonoBalanceError');
      } catch (err) {
        expect(err).toBeInstanceOf(InsufficientBonoBalanceError);
        expect((err as InsufficientBonoBalanceError).code).toBe(INSUFFICIENT_BONO_BALANCE_ERROR);
      }

      // Consumo exacto hasta 0 -> pasa a AGOTADO
      const finalResult = p02.descontarHoras({
        id_familia: familia.id_familia!,
        id_bono_familia: bono.id_bono_familia!,
        duracion_horas: 1.5,
      });
      expect(finalResult.saldoNuevo).toBe(0);
      expect(finalResult.bonoActualizado.estado_bono).toBe('AGOTADO');
    } finally {
      closeTestDatabase(db);
    }
  });
});
