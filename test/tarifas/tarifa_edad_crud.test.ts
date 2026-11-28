import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { DatabaseSync } from 'node:sqlite';
import { ServicioNotFoundError, ServicioService } from '@/core/services/ServicioService.ts';
import {
  TarifaEdadConflictError,
  TarifaEdadNotFoundError,
  TarifaEdadService,
  TarifaEdadValidationError,
} from '@/core/services/TarifaEdadService.ts';
import { ServicioRepository } from '@/infrastructure/repositories/ServicioRepository.ts';
import { TarifaEdadRepository } from '@/infrastructure/repositories/TarifaEdadRepository.ts';
import { closeTestDatabase, createTestDatabase } from '../helpers/testDatabase.ts';

describe('CRUD 05 Tarifas Dinámicas por Edad (ECK-51 / SUB-301-02)', () => {
  let db: DatabaseSync;
  let servicioService: ServicioService;
  let tarifaService: TarifaEdadService;
  let idServicioNinera: number;

  beforeEach(() => {
    db = createTestDatabase({ seed: true });
    const servicioRepo = new ServicioRepository(db);
    const tarifaRepo = new TarifaEdadRepository(db);
    servicioService = new ServicioService(servicioRepo);
    tarifaService = new TarifaEdadService(tarifaRepo, servicioRepo);

    servicioService.inicializarCatalogoBase();
    idServicioNinera = servicioService.obtenerPorCodigo('SRV_NINERA').id_servicio!;
  });

  afterEach(() => {
    closeTestDatabase(db);
  });

  it('inicializa tramos estándar, consulta por edad en meses, actualiza porcentaje y realiza baja lógica', () => {
    const tramos = tarifaService.inicializarTramosPorDefecto(idServicioNinera);
    expect(tramos).toHaveLength(3);

    // 18 meses -> Lactante +30%
    const lactante = tarifaService.obtenerTramoAplicable(idServicioNinera, 18);
    expect(lactante?.porcentaje_recargo).toBe(30);

    // 48 meses (4 años) -> Infantil +15%
    const infantil = tarifaService.obtenerTramoAplicable(idServicioNinera, 48);
    expect(infantil?.porcentaje_recargo).toBe(15);

    // 96 meses (8 años) -> Escolar 0%
    const escolar = tarifaService.obtenerTramoAplicable(idServicioNinera, 96);
    expect(escolar?.porcentaje_recargo).toBe(0);

    // Administrador actualiza porcentaje de recargo sin tocar código fuente
    const actualizado = tarifaService.actualizarTramo(infantil!.id_tarifa!, {
      porcentaje_recargo: 18,
    });
    expect(actualizado.porcentaje_recargo).toBe(18);
    expect(tarifaService.obtenerTramoAplicable(idServicioNinera, 48)?.porcentaje_recargo).toBe(18);

    // Baja lógica del tramo infantil
    expect(tarifaService.darDeBaja(infantil!.id_tarifa!)).toBe(true);
    expect(tarifaService.listarPorServicio(idServicioNinera)).toHaveLength(2);
    expect(tarifaService.listarPorServicio(idServicioNinera, 'all')).toHaveLength(3);
  });

  it('impide solapamientos activos, porcentajes > 100 o < 0, y servicios inexistentes', () => {
    tarifaService.inicializarTramosPorDefecto(idServicioNinera);

    expect(() =>
      tarifaService.crearTramo({
        id_servicio: idServicioNinera,
        rango_edad_min_meses: 12,
        rango_edad_max_meses: 36,
        etiqueta_rango: 'Solapado',
        porcentaje_recargo: 20,
      })
    ).toThrow(TarifaEdadConflictError);

    expect(() =>
      tarifaService.crearTramo({
        id_servicio: idServicioNinera,
        rango_edad_min_meses: 217,
        rango_edad_max_meses: 240,
        etiqueta_rango: 'Fuera de rango porcentaje',
        porcentaje_recargo: 105,
      })
    ).toThrow(TarifaEdadValidationError);

    expect(() =>
      tarifaService.obtenerTramoAplicable(9999, 18)
    ).toThrow(ServicioNotFoundError);

    expect(() => tarifaService.obtenerPorId(9999)).toThrow(TarifaEdadNotFoundError);
  });
});
