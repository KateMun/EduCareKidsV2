import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { DatabaseSync } from 'node:sqlite';
import {
  computeDynamicHourlyRate,
  PricingCalculationEngine,
} from '@/core/services/PricingEngine.ts';
import { ServicioService } from '@/core/services/ServicioService.ts';
import { TarifaEdadService } from '@/core/services/TarifaEdadService.ts';
import { MenorRepository } from '@/infrastructure/repositories/MenorRepository.ts';
import { ServicioRepository } from '@/infrastructure/repositories/ServicioRepository.ts';
import { TarifaEdadRepository } from '@/infrastructure/repositories/TarifaEdadRepository.ts';
import { closeTestDatabase, createTestDatabase } from '../helpers/testDatabase.ts';

describe('PRU-01 · Suite Automatizada de Tarificación Dinámica y Casos Borde (ECK-58 / SUB-303-01)', () => {
  let db: DatabaseSync;
  let servicioService: ServicioService;
  let tarifaService: TarifaEdadService;
  let engine: PricingCalculationEngine;

  beforeEach(() => {
    db = createTestDatabase({ seed: true });
    const servicioRepo = new ServicioRepository(db);
    const tarifaRepo = new TarifaEdadRepository(db);
    const menorRepo = new MenorRepository(db);

    servicioService = new ServicioService(servicioRepo);
    tarifaService = new TarifaEdadService(tarifaRepo, servicioRepo);
    engine = new PricingCalculationEngine(servicioRepo, tarifaRepo, menorRepo);

    const servicios = servicioService.inicializarCatalogoBase();
    for (const srv of servicios) {
      tarifaService.inicializarTramosPorDefecto(srv.id_servicio!);
    }
  });

  afterEach(() => {
    closeTestDatabase(db);
  });

  it('verifica la precisión al céntimo en las 4 combinaciones oficiales de servicio y edad', () => {
    const idNinera = servicioService.obtenerPorCodigo('SRV_NINERA').id_servicio!;
    const idClasePres = servicioService.obtenerPorCodigo('SRV_CLASE_PRES').id_servicio!;
    const idClaseOnline = servicioService.obtenerPorCodigo('SRV_CLASE_ONLINE').id_servicio!;

    // 20.00 EUR * 1.30 = 26.00 EUR (Niñera a lactante 18 meses)
    const q1 = engine.cotizarPorEdadMeses({ id_servicio: idNinera, edadMeses: 18 });
    expect(q1.precioBaseHora).toBe(20.0);
    expect(q1.porcentajeRecargo).toBe(30);
    expect(q1.precioFinalHora).toBe(26.0);

    // 20.00 EUR * 1.15 = 23.00 EUR (Niñera a menor de 4 años = 48 meses)
    const q2 = engine.cotizarPorEdadMeses({ id_servicio: idNinera, edadMeses: 48 });
    expect(q2.precioBaseHora).toBe(20.0);
    expect(q2.porcentajeRecargo).toBe(15);
    expect(q2.precioFinalHora).toBe(23.0);

    // 22.00 EUR * 1.15 = 25.30 EUR (Clase particular presencial a menor de 4 años)
    const q3 = engine.cotizarPorEdadMeses({ id_servicio: idClasePres, edadMeses: 48 });
    expect(q3.precioBaseHora).toBe(22.0);
    expect(q3.porcentajeRecargo).toBe(15);
    expect(q3.precioFinalHora).toBe(25.3);

    // 18.00 EUR * 1.00 = 18.00 EUR (Clase online a escolar de 9 años = 108 meses)
    const q4 = engine.cotizarPorEdadMeses({ id_servicio: idClaseOnline, edadMeses: 108 });
    expect(q4.precioBaseHora).toBe(18.0);
    expect(q4.porcentajeRecargo).toBe(0);
    expect(q4.precioFinalHora).toBe(18.0);
  });

  it('valida casos límite temporales exactos: 24 meses (+30%) vs 25 meses (+15%) y 60 vs 61 meses', () => {
    const idNinera = servicioService.obtenerPorCodigo('SRV_NINERA').id_servicio!;

    const exactamente24Meses = engine.cotizarPorFechaNacimiento({
      id_servicio: idNinera,
      fecha_nacimiento: '2024-12-08',
      referenceDate: '2026-12-08',
    });
    expect(exactamente24Meses.edadMeses).toBe(24);
    expect(exactamente24Meses.porcentajeRecargo).toBe(30);
    expect(exactamente24Meses.precioFinalHora).toBe(26.0);

    const veinticincoMeses = engine.cotizarPorFechaNacimiento({
      id_servicio: idNinera,
      fecha_nacimiento: '2024-11-08',
      referenceDate: '2026-12-08',
    });
    expect(veinticincoMeses.edadMeses).toBe(25);
    expect(veinticincoMeses.porcentajeRecargo).toBe(15);
    expect(veinticincoMeses.precioFinalHora).toBe(23.0);

    const sesentaMeses = engine.cotizarPorEdadMeses({ id_servicio: idNinera, edadMeses: 60 });
    expect(sesentaMeses.porcentajeRecargo).toBe(15);
    expect(sesentaMeses.precioFinalHora).toBe(23.0);

    const sesentaYUnMeses = engine.cotizarPorEdadMeses({ id_servicio: idNinera, edadMeses: 61 });
    expect(sesentaYUnMeses.porcentajeRecargo).toBe(0);
    expect(sesentaYUnMeses.precioFinalHora).toBe(20.0);

    // Precisión monetaria en importes decimales sin errores IEEE 754
    expect(computeDynamicHourlyRate(19.99, 15).precioFinalHora).toBe(22.99);
  });
});
