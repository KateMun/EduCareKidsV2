import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { DatabaseSync } from 'node:sqlite';
import { SedeConfigService } from '@/core/services/SedeConfigService.ts';
import { SedeConfigRepository } from '@/infrastructure/repositories/SedeConfigRepository.ts';
import { closeTestDatabase, createTestDatabase } from '../helpers/testDatabase.ts';

describe('QA Reglas Límite CRUD 15: Radio 25 km y Ventana 20 min (ECK-37 / SUB-103-02)', () => {
  let db: DatabaseSync;
  let service: SedeConfigService;

  beforeEach(() => {
    db = createTestDatabase({ seed: false });
    const repo = new SedeConfigRepository(db);
    service = new SedeConfigService(repo);
  });

  afterEach(() => {
    closeTestDatabase(db);
  });

  it('persiste los valores por defecto oficiales (radio 25 km y margen vial de 20 min) cuando se omiten', () => {
    const sede = service.crearSede({
      nombre_sede: 'Sede Central Por Defecto',
      direccion: 'Calle Mayor 12, Valencia',
    });

    expect(sede.radio_max_km).toBe(25.0);
    expect(sede.margen_minutos).toBe(20);
    expect(sede.activo).toBe(1);
  });

  it('acepta valores borde válidos (0.1 km, 25.0 km y margen vial de 0 min)', () => {
    const sedeMin = service.crearSede({
      nombre_sede: 'Sede Micro Cobertura',
      direccion: 'Calle Colón 1',
      radio_max_km: 0.1,
      margen_minutos: 0,
    });
    expect(sedeMin.radio_max_km).toBe(0.1);
    expect(sedeMin.margen_minutos).toBe(0);

    const sedeMax = service.crearSede({
      nombre_sede: 'Sede Límite 25 km',
      direccion: 'Calle Mayor 12',
      radio_max_km: 25.0,
      margen_minutos: 20,
    });
    expect(sedeMax.radio_max_km).toBe(25.0);
    expect(service.obtenerPorId(sedeMin.id_sede!).activo).toBe(0);
    expect(service.listarTodas()).toHaveLength(2);
  });

  it('rechaza en capa de negocio radios <= 0 km (0, -5), radios > 25 km (25.01, 30) y márgenes negativos', () => {
    expect(() =>
      service.crearSede({ nombre_sede: 'Radio 0', direccion: 'X', radio_max_km: 0 })
    ).toThrow(/Radio de cobertura inválido/);

    expect(() =>
      service.crearSede({ nombre_sede: 'Radio Negativo', direccion: 'X', radio_max_km: -5 })
    ).toThrow(/Radio de cobertura inválido/);

    expect(() =>
      service.crearSede({ nombre_sede: 'Radio 25.01', direccion: 'X', radio_max_km: 25.01 })
    ).toThrow(/Radio de cobertura inválido/);

    expect(() =>
      service.crearSede({ nombre_sede: 'Radio 30', direccion: 'X', radio_max_km: 30 })
    ).toThrow(/Radio de cobertura inválido/);

    expect(() =>
      service.crearSede({ nombre_sede: 'Margen -1', direccion: 'X', radio_max_km: 15, margen_minutos: -1 })
    ).toThrow(/Margen vial inválido/);
  });

  it('rechaza valores fuera de límite directamente en SQLite mediante restricciones CHECK (defensa en profundidad)', () => {
    expect(() => {
      db.prepare(
        "INSERT INTO configuracion_sede (nombre_sede, direccion, radio_max_km, margen_minutos) VALUES ('DDL Zero', 'X', 0, 20)"
      ).run();
    }).toThrow(/CHECK constraint failed/);

    expect(() => {
      db.prepare(
        "INSERT INTO configuracion_sede (nombre_sede, direccion, radio_max_km, margen_minutos) VALUES ('DDL 30km', 'X', 30.0, 20)"
      ).run();
    }).toThrow(/CHECK constraint failed/);

    expect(() => {
      db.prepare(
        "INSERT INTO configuracion_sede (nombre_sede, direccion, radio_max_km, margen_minutos) VALUES ('DDL Neg Margen', 'X', 20.0, -5)"
      ).run();
    }).toThrow(/CHECK constraint failed/);
  });

  it('impide actualizar una sede existente con radio superior a 25 km o margen negativo', () => {
    const sede = service.crearSede({
      nombre_sede: 'Sede Editable',
      direccion: 'Av. Aragón 10',
      radio_max_km: 20,
      margen_minutos: 20,
    });

    expect(() =>
      service.actualizarConfiguracion(sede.id_sede!, { radio_max_km: 30 })
    ).toThrow(/Radio de cobertura inválido/);

    expect(() =>
      service.actualizarConfiguracion(sede.id_sede!, { margen_minutos: -10 })
    ).toThrow(/Margen vial inválido/);

    const actualizada = service.actualizarConfiguracion(sede.id_sede!, {
      radio_max_km: 25,
      margen_minutos: 25,
    });
    expect(actualizada.radio_max_km).toBe(25);
    expect(actualizada.margen_minutos).toBe(25);
  });
});
