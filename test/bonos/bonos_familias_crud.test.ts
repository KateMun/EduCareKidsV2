import { describe, expect, it } from 'vitest';
import {
  BonoFamiliaNotFoundError,
  BonoFamiliaService,
  BonoFamiliaValidationError,
} from '../../src/core/services/BonoFamiliaService.ts';
import { CatalogoBonosService } from '../../src/core/services/CatalogoBonosService.ts';
import { BonoFamiliaRepository } from '../../src/infrastructure/repositories/BonoFamiliaRepository.ts';
import { CatalogoBonoRepository } from '../../src/infrastructure/repositories/CatalogoBonoRepository.ts';
import { FamiliaRepository } from '../../src/infrastructure/repositories/FamiliaRepository.ts';
import { closeTestDatabase, createTestDatabase } from '../helpers/testDatabase.ts';

describe('CRUD 12 · bonos_familias (SUB-501-02 / ECK-73)', () => {
  it('permite adquirir bonos, consultar saldo decimal acumulado, actualizar y caducar', () => {
    const db = createTestDatabase();
    try {
      const famRepo = new FamiliaRepository(db);
      const catRepo = new CatalogoBonoRepository(db);
      const bonoRepo = new BonoFamiliaRepository(db);
      const catService = new CatalogoBonosService(catRepo);
      const service = new BonoFamiliaService(bonoRepo, catRepo, famRepo);

      const familia = famRepo.create({
        nombre_titular: 'Ana',
        apellidos_titular: 'López',
        dni_nie: '12345678A',
        email: 'ana.bonos@example.com',
        telefono: '600111222',
        direccion_postal: 'Calle Paz 10',
        codigo_postal: '46002',
        distancia_sede_km: 4.5,
      });

      const [bono5] = catService.asegurarCatalogoPorDefecto();
      const adquirido = service.adquirirBono({
        id_familia: familia.id_familia!,
        id_catalogo_bono: bono5!.id_catalogo_bono!,
        fecha_referencia: '2026-12-19',
      });

      expect(adquirido.horas_iniciales).toBe(5);
      expect(adquirido.horas_restantes).toBe(5);
      expect(adquirido.fecha_caducidad).toBe('2027-02-17');
      expect(adquirido.estado_bono).toBe('ACTIVO');

      // Ajuste a fracción decimal (3.5 h)
      const actualizado = service.actualizarSaldo(adquirido.id_bono_familia!, {
        horas_restantes: 3.5,
      });
      expect(actualizado.horas_restantes).toBe(3.5);
      expect(service.consultarSaldoDisponible(familia.id_familia!)).toBe(3.5);

      // Agotamiento automático al llegar a 0
      const agotado = service.actualizarSaldo(adquirido.id_bono_familia!, {
        horas_restantes: 0,
      });
      expect(agotado.estado_bono).toBe('AGOTADO');
      expect(service.consultarSaldoDisponible(familia.id_familia!)).toBe(0);

      // Caducidad lógica
      expect(service.caducarBono(adquirido.id_bono_familia!)).toBe(true);
      expect(service.obtenerPorId(adquirido.id_bono_familia!).estado_bono).toBe('CADUCADO');
      expect(() => service.obtenerPorId(9999)).toThrow(BonoFamiliaNotFoundError);
    } finally {
      closeTestDatabase(db);
    }
  });

  it('impide saldos negativos tanto en dominio como mediante CHECK en SQLite', () => {
    const db = createTestDatabase();
    try {
      const famRepo = new FamiliaRepository(db);
      const catRepo = new CatalogoBonoRepository(db);
      const bonoRepo = new BonoFamiliaRepository(db);
      const catService = new CatalogoBonosService(catRepo);
      const service = new BonoFamiliaService(bonoRepo, catRepo, famRepo);

      const familia = famRepo.create({
        nombre_titular: 'Carlos',
        apellidos_titular: 'Ruiz',
        dni_nie: '23456789B',
        email: 'carlos.bonos@example.com',
        telefono: '600333444',
        direccion_postal: 'Av. Puerto 5',
        codigo_postal: '46021',
        distancia_sede_km: 6.0,
      });
      const [bono5] = catService.asegurarCatalogoPorDefecto();
      const bono = service.adquirirBono({
        id_familia: familia.id_familia!,
        id_catalogo_bono: bono5!.id_catalogo_bono!,
      });

      expect(() =>
        service.actualizarSaldo(bono.id_bono_familia!, { horas_restantes: -1.5 })
      ).toThrow(BonoFamiliaValidationError);

      expect(() => {
        db.prepare('UPDATE bonos_familias SET horas_restantes = -0.5 WHERE id_bono_familia = ?').run(
          bono.id_bono_familia!
        );
      }).toThrow();
    } finally {
      closeTestDatabase(db);
    }
  });
});
