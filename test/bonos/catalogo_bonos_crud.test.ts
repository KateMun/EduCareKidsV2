import { describe, expect, it } from 'vitest';
import {
  CatalogoBonoNotFoundError,
  CatalogoBonoValidationError,
  CatalogoBonosService,
} from '../../src/core/services/CatalogoBonosService.ts';
import { CatalogoBonoRepository } from '../../src/infrastructure/repositories/CatalogoBonoRepository.ts';
import { closeTestDatabase, createTestDatabase } from '../helpers/testDatabase.ts';

describe('CRUD 11 · catalogo_bonos (SUB-501-01 / ECK-72)', () => {
  it('siembra de forma idempotente los paquetes de 5h (-5%), 10h (-10%) y 20h (-15%) y soporta READ/UPDATE/DELETE lógico', () => {
    const db = createTestDatabase();
    try {
      const repo = new CatalogoBonoRepository(db);
      const service = new CatalogoBonosService(repo);

      const seeded = service.asegurarCatalogoPorDefecto();
      expect(seeded).toHaveLength(3);
      expect(seeded.map((b) => [b.horas_totales, b.porcentaje_descuento, b.precio_total])).toEqual([
        [5, 5, 95],
        [10, 10, 180],
        [20, 15, 340],
      ]);

      // Idempotencia
      const secondCall = service.asegurarCatalogoPorDefecto();
      expect(secondCall).toHaveLength(3);

      // UPDATE
      const bono10 = seeded[1]!;
      const updated = service.actualizarBono(bono10.id_catalogo_bono!, {
        porcentaje_descuento: 12,
        precio_total: 176,
        dias_validez: 120,
      });
      expect(updated.porcentaje_descuento).toBe(12);
      expect(updated.precio_total).toBe(176);
      expect(updated.dias_validez).toBe(120);

      // Filtro por horas
      const solo20 = service.listarBonos({ horas_totales: 20 });
      expect(solo20).toHaveLength(1);
      expect(solo20[0]?.horas_totales).toBe(20);

      // DELETE lógico
      service.desactivarBono(bono10.id_catalogo_bono!);
      expect(service.listarBonos({ activo: 1 })).toHaveLength(2);
      expect(service.listarBonos({ activo: 'all' })).toHaveLength(3);
      expect(() => service.obtenerPorId(9999)).toThrow(CatalogoBonoNotFoundError);
    } finally {
      closeTestDatabase(db);
    }
  });

  it('rechaza paquetes con horas no permitidas, precio <= 0 o descuento inválido', () => {
    const db = createTestDatabase();
    try {
      const service = new CatalogoBonosService(new CatalogoBonoRepository(db));

      expect(() =>
        service.crearBonoCatalogo({
          nombre_bono: 'Paquete Inválido',
          horas_totales: 8 as 5,
          precio_total: 120,
        })
      ).toThrow(CatalogoBonoValidationError);

      expect(() =>
        service.crearBonoCatalogo({
          nombre_bono: 'Paquete Gratis',
          horas_totales: 5,
          precio_total: 0,
        })
      ).toThrow(CatalogoBonoValidationError);

      expect(() =>
        service.crearBonoCatalogo({
          nombre_bono: 'Paquete Descuento Excesivo',
          horas_totales: 10,
          precio_total: 100,
          porcentaje_descuento: 110,
        })
      ).toThrow(CatalogoBonoValidationError);

      // Restricción CHECK directa en SQLite
      expect(() => {
        db.prepare(
          `INSERT INTO catalogo_bonos (nombre_bono, horas_totales, precio_total, porcentaje_descuento, dias_validez)
           VALUES ('Mal CHECK', 7, 100, 0, 30)`
        ).run();
      }).toThrow();
    } finally {
      closeTestDatabase(db);
    }
  });
});
