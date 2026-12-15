import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { DatabaseSync } from 'node:sqlite';
import {
  FranjaHorariaClosedError,
  FranjaHorariaNotFoundError,
  FranjaHorariaService,
  FranjaHorariaValidationError,
} from '@/core/services/FranjaHorariaService.ts';
import { FranjaHorariaRepository } from '@/infrastructure/repositories/FranjaHorariaRepository.ts';
import { closeTestDatabase, createTestDatabase } from '../helpers/testDatabase.ts';

describe('CRUD 08 Franjas Horarias y Turnos Operativos (ECK-62 / SUB-401-02)', () => {
  let db: DatabaseSync;
  let service: FranjaHorariaService;

  beforeEach(() => {
    db = createTestDatabase({ seed: true });
    service = new FranjaHorariaService(new FranjaHorariaRepository(db));
  });

  afterEach(() => {
    closeTestDatabase(db);
  });

  it('inicializa el cuadrante semanal L-D, acepta horario laboral y rechaza domingos o fuera de turno', () => {
    const franjas = service.inicializarTurnosPorDefecto();
    expect(franjas).toHaveLength(7);

    // Lunes 2026-12-14 de 10:00 a 12:00 dentro de 08:00-20:00
    const lunes = service.validarHorarioOperativo('2026-12-14', '10:00', '12:00');
    expect(lunes.dia_semana).toBe(1);
    expect(lunes.es_laborable).toBe(1);

    // Sábado 2026-12-19 de 13:00 a 15:00 excede el cierre de las 14:00
    expect(() =>
      service.validarHorarioOperativo('2026-12-19', '13:00', '15:00')
    ).toThrow(FranjaHorariaClosedError);

    // Domingo 2026-12-20 marcado como no laborable
    expect(() =>
      service.validarHorarioOperativo('2026-12-20', '10:00', '11:00')
    ).toThrow(FranjaHorariaClosedError);
  });

  it('permite bloqueos administrativos de turnos (festivos), actualización y baja lógica', () => {
    service.inicializarTurnosPorDefecto();
    const lunes = service.listarFranjas({ dia_semana: 1 })[0];

    // Administrador marca temporalmente ese lunes como no laborable / mantenimiento
    const actualizado = service.actualizarFranja(lunes.id_franja!, {
      es_laborable: 0,
    });
    expect(actualizado.es_laborable).toBe(0);

    expect(() =>
      service.validarHorarioOperativo('2026-12-14', '10:00', '11:00')
    ).toThrow(FranjaHorariaClosedError);

    // Baja lógica de la franja
    expect(service.darDeBaja(lunes.id_franja!)).toBe(true);
    expect(service.listarFranjas({ dia_semana: 1 })).toHaveLength(0);
    expect(service.listarFranjas({ dia_semana: 1, activo: 'all' })).toHaveLength(1);
  });

  it('valida día ISO 1..7, rango horario e IDs inexistentes', () => {
    expect(() =>
      service.crearFranja({
        dia_semana: 9,
        hora_inicio: '09:00',
        hora_fin: '13:00',
        turno: 'MANANA',
      })
    ).toThrow(FranjaHorariaValidationError);

    expect(() =>
      service.crearFranja({
        dia_semana: 2,
        hora_inicio: '14:00',
        hora_fin: '10:00',
        turno: 'TARDE',
      })
    ).toThrow(FranjaHorariaValidationError);

    expect(() => service.obtenerPorId(9999)).toThrow(FranjaHorariaNotFoundError);
  });
});
