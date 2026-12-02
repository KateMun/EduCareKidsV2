import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { DatabaseSync } from 'node:sqlite';
import {
  MateriaConflictError,
  MateriaNotFoundError,
  MateriaService,
  MateriaValidationError,
} from '@/core/services/MateriaService.ts';
import { MateriaRepository } from '@/infrastructure/repositories/MateriaRepository.ts';
import { closeTestDatabase, createTestDatabase } from '../helpers/testDatabase.ts';

describe('CRUD 06 Catálogo de Materias de Apoyo Escolar (ECK-54 / SUB-302-01)', () => {
  let db: DatabaseSync;
  let service: MateriaService;

  beforeEach(() => {
    db = createTestDatabase({ seed: true });
    service = new MateriaService(new MateriaRepository(db));
  });

  afterEach(() => {
    closeTestDatabase(db);
  });

  it('inicializa materias base por etapa educativa y filtra por Infantil, Primaria y ESO', () => {
    const primera = service.inicializarCatalogoBase();
    const segunda = service.inicializarCatalogoBase();

    expect(primera).toHaveLength(7);
    expect(segunda).toHaveLength(7);

    expect(service.listarMaterias({ etapa_educativa: 'INFANTIL' }).total).toBe(2);
    expect(service.listarMaterias({ etapa_educativa: 'PRIMARIA' }).total).toBe(3);
    expect(service.listarMaterias({ etapa_educativa: 'ESO' }).total).toBe(2);
  });

  it('ejecuta CREATE, READ, UPDATE y baja lógica preservando histórico', () => {
    const creada = service.crearMateria({
      codigo_materia: 'pri_conocimiento',
      nombre_materia: 'Ciencias de la Naturaleza',
      etapa_educativa: 'PRIMARIA',
      descripcion: 'Ecosistemas y cuerpo humano',
    });

    expect(creada.id_materia).toBeGreaterThan(0);
    expect(creada.codigo_materia).toBe('PRI_CONOCIMIENTO');

    const actualizada = service.actualizarMateria(creada.id_materia!, {
      descripcion: 'Ciencias Naturales y Experimentación',
      etapa_educativa: 'ESO',
    });
    expect(actualizada.etapa_educativa).toBe('ESO');

    expect(service.darDeBaja(creada.id_materia!)).toBe(true);
    expect(service.listarMaterias().total).toBe(0);
    expect(service.listarMaterias({ activo: 'all' }).total).toBe(1);
    expect(service.obtenerPorId(creada.id_materia!).activo).toBe(0);
  });

  it('rechaza códigos duplicados, etapas fuera del CHECK 3FN e IDs inexistentes', () => {
    service.crearMateria({
      codigo_materia: 'MAT_TEST',
      nombre_materia: 'Matemáticas',
      etapa_educativa: 'PRIMARIA',
    });

    expect(() =>
      service.crearMateria({
        codigo_materia: 'mat_test',
        nombre_materia: 'Otra',
        etapa_educativa: 'PRIMARIA',
      })
    ).toThrow(MateriaConflictError);

    expect(() =>
      service.crearMateria({
        codigo_materia: 'MAT_BAD',
        nombre_materia: 'Universidad',
        etapa_educativa: 'UNIVERSIDAD' as 'ESO',
      })
    ).toThrow(MateriaValidationError);

    expect(() => service.obtenerPorId(9999)).toThrow(MateriaNotFoundError);
  });
});
