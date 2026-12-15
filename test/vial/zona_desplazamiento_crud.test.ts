import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { DatabaseSync } from 'node:sqlite';
import {
  ZonaDesplazamientoConflictError,
  ZonaDesplazamientoNotFoundError,
  ZonaDesplazamientoService,
  ZonaDesplazamientoValidationError,
} from '@/core/services/ZonaDesplazamientoService.ts';
import { ZonaDesplazamientoRepository } from '@/infrastructure/repositories/ZonaDesplazamientoRepository.ts';
import { closeTestDatabase, createTestDatabase } from '../helpers/testDatabase.ts';

describe('CRUD 09 Zonas de Desplazamiento hasta 25 km (ECK-65 / SUB-402-01)', () => {
  let db: DatabaseSync;
  let service: ZonaDesplazamientoService;

  beforeEach(() => {
    db = createTestDatabase({ seed: true });
    service = new ZonaDesplazamientoService(new ZonaDesplazamientoRepository(db));
  });

  afterEach(() => {
    closeTestDatabase(db);
  });

  it('inicializa los 3 tramos estándar y consulta suplemento y tiempo vial según km', () => {
    const zonas = service.inicializarZonasPorDefecto();
    expect(zonas).toHaveLength(3);

    const tramo1 = service.consultarPorDistanciaKm(3.5);
    expect(tramo1?.suplemento_desplazamiento).toBe(0);
    expect(tramo1?.tiempo_estimado_minutos).toBe(10);

    const tramo2 = service.consultarPorDistanciaKm(12);
    expect(tramo2?.suplemento_desplazamiento).toBe(5);
    expect(tramo2?.tiempo_estimado_minutos).toBe(20);

    const tramo3 = service.consultarPorDistanciaKm(25);
    expect(tramo3?.suplemento_desplazamiento).toBe(10);
    expect(tramo3?.tiempo_estimado_minutos).toBe(25);

    const actualizada = service.actualizarZona(tramo2!.id_zona!, {
      suplemento_desplazamiento: 6.5,
    });
    expect(actualizada.suplemento_desplazamiento).toBe(6.5);

    expect(service.darDeBaja(tramo3!.id_zona!)).toBe(true);
    expect(service.listarZonas()).toHaveLength(2);
  });

  it('impide superar el límite estricto de 25.0 km, solapamientos e IDs inexistentes', () => {
    service.inicializarZonasPorDefecto();

    expect(() => service.consultarPorDistanciaKm(28)).toThrow(ZonaDesplazamientoValidationError);

    expect(() =>
      service.crearZona({
        nombre_zona: 'Tramo Ilegal >25km',
        distancia_min_km: 25.1,
        distancia_max_km: 30,
        suplemento_desplazamiento: 15,
      })
    ).toThrow(ZonaDesplazamientoValidationError);

    expect(() =>
      service.crearZona({
        nombre_zona: 'Solapada',
        distancia_min_km: 4,
        distancia_max_km: 8,
        suplemento_desplazamiento: 3,
      })
    ).toThrow(ZonaDesplazamientoConflictError);

    expect(() => service.obtenerPorId(9999)).toThrow(ZonaDesplazamientoNotFoundError);
  });
});
