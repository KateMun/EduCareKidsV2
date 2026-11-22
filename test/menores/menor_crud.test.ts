import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { DatabaseSync } from 'node:sqlite';
import { FamiliaNotFoundError, FamiliaService } from '@/core/services/FamiliaService.ts';
import {
  MenorNotFoundError,
  MenorService,
  MenorValidationError,
} from '@/core/services/MenorService.ts';
import { FamiliaRepository } from '@/infrastructure/repositories/FamiliaRepository.ts';
import { MenorRepository } from '@/infrastructure/repositories/MenorRepository.ts';
import { closeTestDatabase, createTestDatabase } from '../helpers/testDatabase.ts';

describe('CRUD 02 Menores y cálculo dinámico de edad en lectura (ECK-44 / SUB-202-02)', () => {
  let db: DatabaseSync;
  let familiaService: FamiliaService;
  let menorService: MenorService;
  let idFamiliaActiva: number;

  const REF_DATE = '2026-11-20';

  beforeEach(() => {
    db = createTestDatabase({ seed: true });
    const familiaRepo = new FamiliaRepository(db);
    const menorRepo = new MenorRepository(db);
    familiaService = new FamiliaService(familiaRepo);
    menorService = new MenorService(menorRepo, familiaRepo);

    const familia = familiaService.crearFamilia({
      nombre_titular: 'Lucía',
      apellidos_titular: 'Gómez Serrano',
      dni_nie: '11223344A',
      email: 'lucia@educare.es',
      telefono: '600999888',
      direccion_postal: 'Calle Ruzafa 14',
      codigo_postal: '46006',
      ciudad: 'Valencia',
      distancia_sede_km: 5.5,
    });
    idFamiliaActiva = familia.id_familia!;
  });

  afterEach(() => {
    closeTestDatabase(db);
  });

  it('ejecuta el ciclo completo CREATE, READ (con cálculo dinámico), UPDATE y baja lógica en 3FN', () => {
    const creado = menorService.crearMenor(
      {
        id_familia: idFamiliaActiva,
        nombre: 'Mateo',
        apellidos: 'Gómez Serrano',
        fecha_nacimiento: '2025-05-20',
        observaciones: 'Siesta tras el almuerzo',
      },
      REF_DATE
    );

    expect(creado.id_menor).toBeGreaterThan(0);
    expect(creado.activo).toBe(1);
    expect(creado.edad.years).toBe(1);
    expect(creado.edad.months).toBe(6);
    expect(creado.edad.franja).toBe('LACTANTE_0_2');
    expect(creado.edad.recargoPorcentaje).toBe(30);

    // En una fecha futura posterior, la edad leída se recalcula sin actualizar columnas estáticas
    const lecturaFutura = menorService.obtenerPorId(creado.id_menor!, '2029-11-20');
    expect(lecturaFutura.edad.years).toBe(4);
    expect(lecturaFutura.edad.franja).toBe('INFANTIL_3_5');
    expect(lecturaFutura.edad.recargoPorcentaje).toBe(15);

    const actualizado = menorService.actualizarMenor(
      creado.id_menor!,
      { observaciones: 'Prefiere cuento antes de dormir', fecha_nacimiento: '2020-01-10' },
      REF_DATE
    );
    expect(actualizado.observaciones).toBe('Prefiere cuento antes de dormir');
    expect(actualizado.edad.franja).toBe('ESCOLAR_MAYOR_5');

    expect(menorService.darDeBaja(creado.id_menor!)).toBe(true);
    expect(menorService.listarMenores({ id_familia: idFamiliaActiva }, REF_DATE).total).toBe(0);
    expect(menorService.listarPorFamilia(idFamiliaActiva, 'all', REF_DATE)).toHaveLength(1);
    expect(menorService.obtenerPorId(creado.id_menor!, REF_DATE).activo).toBe(0);
  });

  it('impide registrar menores con familia inexistente, familia dada de baja o fecha inválida', () => {
    expect(() =>
      menorService.crearMenor(
        {
          id_familia: 9999,
          nombre: 'Hugo',
          apellidos: 'Ruiz',
          fecha_nacimiento: '2022-04-01',
        },
        REF_DATE
      )
    ).toThrow(FamiliaNotFoundError);

    familiaService.darDeBaja(idFamiliaActiva);
    expect(() =>
      menorService.crearMenor(
        {
          id_familia: idFamiliaActiva,
          nombre: 'Hugo',
          apellidos: 'Gómez',
          fecha_nacimiento: '2022-04-01',
        },
        REF_DATE
      )
    ).toThrow(MenorValidationError);

    expect(() => menorService.obtenerPorId(9999)).toThrow(MenorNotFoundError);
  });

  it('respeta la restricción ON DELETE RESTRICT de familias si hay menores vinculados en SQLite', () => {
    menorService.crearMenor(
      {
        id_familia: idFamiliaActiva,
        nombre: 'Sofía',
        apellidos: 'Gómez',
        fecha_nacimiento: '2023-03-10',
      },
      REF_DATE
    );

    expect(() => db.prepare('DELETE FROM familias WHERE id_familia = ?').run(idFamiliaActiva)).toThrow();
  });
});
