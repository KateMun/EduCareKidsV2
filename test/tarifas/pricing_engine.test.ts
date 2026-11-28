import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { DatabaseSync } from 'node:sqlite';
import { FamiliaService } from '@/core/services/FamiliaService.ts';
import { MenorNotFoundError, MenorService } from '@/core/services/MenorService.ts';
import {
  computeDynamicHourlyRate,
  PricingCalculationEngine,
  PricingValidationError,
} from '@/core/services/PricingEngine.ts';
import { ServicioNotFoundError, ServicioService } from '@/core/services/ServicioService.ts';
import { TarifaEdadService } from '@/core/services/TarifaEdadService.ts';
import { FamiliaRepository } from '@/infrastructure/repositories/FamiliaRepository.ts';
import { MenorRepository } from '@/infrastructure/repositories/MenorRepository.ts';
import { ServicioRepository } from '@/infrastructure/repositories/ServicioRepository.ts';
import { TarifaEdadRepository } from '@/infrastructure/repositories/TarifaEdadRepository.ts';
import { closeTestDatabase, createTestDatabase } from '../helpers/testDatabase.ts';

describe('Motor de Cálculo Tarifario PricingEngine (ECK-52 / SUB-301-03)', () => {
  let db: DatabaseSync;
  let servicioService: ServicioService;
  let tarifaService: TarifaEdadService;
  let familiaService: FamiliaService;
  let menorService: MenorService;
  let engine: PricingCalculationEngine;
  let idNinera: number;
  let idClaseOnline: number;

  const REF_DATE = '2026-11-27';

  beforeEach(() => {
    db = createTestDatabase({ seed: true });
    const servicioRepo = new ServicioRepository(db);
    const tarifaRepo = new TarifaEdadRepository(db);
    const familiaRepo = new FamiliaRepository(db);
    const menorRepo = new MenorRepository(db);

    servicioService = new ServicioService(servicioRepo);
    tarifaService = new TarifaEdadService(tarifaRepo, servicioRepo);
    familiaService = new FamiliaService(familiaRepo);
    menorService = new MenorService(menorRepo, familiaRepo);
    engine = new PricingCalculationEngine(servicioRepo, tarifaRepo, menorRepo);

    const catalogo = servicioService.inicializarCatalogoBase();
    for (const s of catalogo) {
      tarifaService.inicializarTramosPorDefecto(s.id_servicio!);
    }

    idNinera = servicioService.obtenerPorCodigo('SRV_NINERA').id_servicio!;
    idClaseOnline = servicioService.obtenerPorCodigo('SRV_CLASE_ONLINE').id_servicio!;
  });

  afterEach(() => {
    closeTestDatabase(db);
  });

  it('aplica exactamente +30% (26.00 €/h), +15% (23.00 €/h) y 0% (20.00 €/h) sobre Niñera 20 €/h', () => {
    const fam = familiaService.crearFamilia({
      nombre_titular: 'Ana',
      apellidos_titular: 'Ruiz',
      dni_nie: '11112222H',
      email: 'ana@educare.es',
      telefono: '600112233',
      direccion_postal: 'Calle Paz 1',
      codigo_postal: '46003',
      distancia_sede_km: 3,
    });

    const lactante = menorService.crearMenor(
      {
        id_familia: fam.id_familia!,
        nombre: 'Leo',
        apellidos: 'Ruiz',
        fecha_nacimiento: '2025-05-27', // 18 meses
      },
      REF_DATE
    );
    const infantil = menorService.crearMenor(
      {
        id_familia: fam.id_familia!,
        nombre: 'Mia',
        apellidos: 'Ruiz',
        fecha_nacimiento: '2022-11-27', // 4 años (48 meses)
      },
      REF_DATE
    );
    const escolar = menorService.crearMenor(
      {
        id_familia: fam.id_familia!,
        nombre: 'Hugo',
        apellidos: 'Ruiz',
        fecha_nacimiento: '2018-11-27', // 8 años (96 meses)
      },
      REF_DATE
    );

    const quoteLactante = engine.cotizarParaMenor({
      id_servicio: idNinera,
      id_menor: lactante.id_menor!,
      referenceDate: REF_DATE,
    });
    expect(quoteLactante.precioBaseHora).toBe(20);
    expect(quoteLactante.porcentajeRecargo).toBe(30);
    expect(quoteLactante.precioFinalHora).toBe(26);
    expect(quoteLactante.origenTarifa).toBe('REGLA_BD');

    const quoteInfantil = engine.cotizarParaMenor({
      id_servicio: idNinera,
      id_menor: infantil.id_menor!,
      referenceDate: REF_DATE,
      duracionHoras: 2,
    });
    expect(quoteInfantil.precioFinalHora).toBe(23);
    expect(quoteInfantil.importeTotal).toBe(46);

    const quoteEscolar = engine.cotizarParaMenor({
      id_servicio: idNinera,
      id_menor: escolar.id_menor!,
      referenceDate: REF_DATE,
    });
    expect(quoteEscolar.precioFinalHora).toBe(20);
  });

  it('evita anomalías IEEE 754 al redondear en céntimos enteros (ej. 18 €/h + 30% = 23.40 €/h)', () => {
    const breakdown = computeDynamicHourlyRate(18.0, 30, 1.5);
    expect(breakdown.precioFinalHora).toBe(23.4);
    expect(breakdown.importeRecargoHora).toBe(5.4);
    expect(breakdown.importeTotal).toBe(35.1);

    const onlineQuote = engine.cotizarPorEdadMeses({
      id_servicio: idClaseOnline,
      edadMeses: 18,
    });
    expect(onlineQuote.precioFinalHora).toBe(23.4);
  });

  it('reacciona a cambios administrativos en tarifas_edad y valida entidades activas', () => {
    const tramos = tarifaService.listarPorServicio(idNinera);
    const tramoLactante = tramos.find((t) => t.rango_edad_min_meses === 0)!;

    tarifaService.actualizarTramo(tramoLactante.id_tarifa!, { porcentaje_recargo: 25 });
    const actualizado = engine.cotizarPorEdadMeses({ id_servicio: idNinera, edadMeses: 12 });
    expect(actualizado.porcentajeRecargo).toBe(25);
    expect(actualizado.precioFinalHora).toBe(25);

    expect(() =>
      engine.cotizarPorEdadMeses({ id_servicio: 9999, edadMeses: 18 })
    ).toThrow(ServicioNotFoundError);

    expect(() =>
      engine.cotizarParaMenor({ id_servicio: idNinera, id_menor: 9999 })
    ).toThrow(MenorNotFoundError);

    servicioService.darDeBaja(idNinera);
    expect(() =>
      engine.cotizarPorEdadMeses({ id_servicio: idNinera, edadMeses: 18 })
    ).toThrow(PricingValidationError);
  });
});
