import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { DatabaseSync } from 'node:sqlite';
import { SedeConfigService } from '@/core/services/SedeConfigService.ts';
import { SedeConfigRepository } from '@/infrastructure/repositories/SedeConfigRepository.ts';
import { closeTestDatabase, createTestDatabase } from '../helpers/testDatabase.ts';

describe('Smoke Tests: Inicialización, Teardown y Ciclo CRUD 15 (ECK-34 / SUB-102-03)', () => {
  let db: DatabaseSync;
  let sedeService: SedeConfigService;

  beforeEach(() => {
    db = createTestDatabase({ seed: false });
    const repo = new SedeConfigRepository(db);
    sedeService = new SedeConfigService(repo);
  });

  afterEach(() => {
    closeTestDatabase(db);
  });

  it('ejecuta el ciclo completo CREATE, READ, UPDATE y DELETE lógico sobre configuracion_sede', () => {
    // 1. CREATE: Crear registro de sede de prueba
    const creada = sedeService.crearSede({
      nombre_sede: 'Sede Central Smoke Test',
      direccion: 'Calle Mayor 12',
      codigo_postal: '46001',
      ciudad: 'Valencia',
      radio_max_km: 25.0,
      margen_minutos: 20,
      normativa_interna: 'Normativa de smoke test',
    });

    expect(creada.id_sede).toBeGreaterThan(0);
    expect(creada.activo).toBe(1);

    // 2. READ: Leer y comprobar radio de 25 km y margen de 20 min
    const leida = sedeService.obtenerConfiguracionActiva();
    expect(leida.id_sede).toBe(creada.id_sede);
    expect(leida.radio_max_km).toBe(25);
    expect(leida.margen_minutos).toBe(20);

    // 3. UPDATE: Actualizar radio a 20 km
    const actualizada = sedeService.actualizarConfiguracion(creada.id_sede!, {
      radio_max_km: 20,
    });
    expect(actualizada.radio_max_km).toBe(20);
    expect(actualizada.margen_minutos).toBe(20);

    // 4. DELETE (baja lógica): Borrar lógicamente y comprobar estado inactivo
    const dadaDeBaja = sedeService.darDeBaja(creada.id_sede!);
    expect(dadaDeBaja).toBe(true);

    const historico = sedeService.obtenerPorId(creada.id_sede!);
    expect(historico.activo).toBe(0);
    expect(() => sedeService.obtenerConfiguracionActiva()).toThrow(
      /No se encontró ninguna configuración de sede activa/
    );
  });
});
