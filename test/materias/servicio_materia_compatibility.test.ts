import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { DatabaseSync } from 'node:sqlite';
import { FamiliaService } from '@/core/services/FamiliaService.ts';
import { MateriaNotFoundError, MateriaService } from '@/core/services/MateriaService.ts';
import { MenorService } from '@/core/services/MenorService.ts';
import {
  ServicioMateriaEligibilityService,
  ServicioMateriaIncompatibleError,
} from '@/core/services/ServicioMateriaEligibilityService.ts';
import { ServicioNotFoundError, ServicioService } from '@/core/services/ServicioService.ts';
import { FamiliaRepository } from '@/infrastructure/repositories/FamiliaRepository.ts';
import { MateriaRepository } from '@/infrastructure/repositories/MateriaRepository.ts';
import { MenorRepository } from '@/infrastructure/repositories/MenorRepository.ts';
import { ServicioRepository } from '@/infrastructure/repositories/ServicioRepository.ts';
import { closeTestDatabase, createTestDatabase } from '../helpers/testDatabase.ts';

describe('Compatibilidad Referencial Servicios-Materias (ECK-55 / SUB-302-02)', () => {
  let db: DatabaseSync;
  let servicioService: ServicioService;
  let materiaService: MateriaService;
  let compatibilityService: ServicioMateriaEligibilityService;
  let familiaService: FamiliaService;
  let menorService: MenorService;

  beforeEach(() => {
    db = createTestDatabase({ seed: true });
    const servicioRepo = new ServicioRepository(db);
    const materiaRepo = new MateriaRepository(db);
    const familiaRepo = new FamiliaRepository(db);
    const menorRepo = new MenorRepository(db);

    servicioService = new ServicioService(servicioRepo);
    materiaService = new MateriaService(materiaRepo);
    compatibilityService = new ServicioMateriaEligibilityService(servicioRepo, materiaRepo);
    familiaService = new FamiliaService(familiaRepo);
    menorService = new MenorService(menorRepo, familiaRepo);

    servicioService.inicializarCatalogoBase();
    materiaService.inicializarCatalogoBase();
  });

  afterEach(() => {
    closeTestDatabase(db);
  });

  it('permite asociar materias a SRV_CLASE_PRES, SRV_CLASE_ONLINE y SRV_TUTORIA_ASINC e impide hacerlo con SRV_NINERA', () => {
    const matematicas = materiaService.obtenerPorCodigo('PRI_MATEMATICAS');

    for (const codigo of ['SRV_CLASE_PRES', 'SRV_CLASE_ONLINE', 'SRV_TUTORIA_ASINC']) {
      const srv = servicioService.obtenerPorCodigo(codigo);
      const check = compatibilityService.validarCompatibilidad(
        srv.id_servicio!,
        matematicas.id_materia!
      );
      expect(check.admiteMaterias).toBe(true);
      expect(check.materia?.codigo_materia).toBe('PRI_MATEMATICAS');

      const disponibles = compatibilityService.listarMateriasCompatiblesPorServicio(srv.id_servicio!);
      expect(disponibles.admiteMaterias).toBe(true);
      expect(disponibles.materias.length).toBe(7);
    }

    const ninera = servicioService.obtenerPorCodigo('SRV_NINERA');
    expect(() =>
      compatibilityService.validarCompatibilidad(ninera.id_servicio!, matematicas.id_materia!)
    ).toThrow(ServicioMateriaIncompatibleError);

    const disponiblesNinera = compatibilityService.listarMateriasCompatiblesPorServicio(
      ninera.id_servicio!
    );
    expect(disponiblesNinera.admiteMaterias).toBe(false);
    expect(disponiblesNinera.materias).toEqual([]);
  });

  it('protege integridad referencial 3FN ante entregas_tutoria históricas y errores de existencia', () => {
    const fam = familiaService.crearFamilia({
      nombre_titular: 'Laura',
      apellidos_titular: 'Cano',
      dni_nie: '88776655Z',
      email: 'laura.cano@educare.es',
      telefono: '611998877',
      direccion_postal: 'Calle Mayor 5',
      codigo_postal: '46001',
      distancia_sede_km: 2,
    });
    const menor = menorService.crearMenor(
      {
        id_familia: fam.id_familia!,
        nombre: 'Iker',
        apellidos: 'Cano',
        fecha_nacimiento: '2018-04-10',
      },
      '2026-12-01'
    );
    const materia = materiaService.obtenerPorCodigo('PRI_MATEMATICAS');

    db.prepare(
      `INSERT INTO entregas_tutoria (id_menor, id_materia, titulo_actividad, descripcion_duda)
       VALUES (?, ?, 'Fracciones', 'Duda ejercicio 4')`
    ).run(menor.id_menor!, materia.id_materia!);

    // ON DELETE RESTRICT impide borrar físicamente la materia con entregas vinculadas
    expect(() =>
      db.prepare('DELETE FROM materias_apoyo WHERE id_materia = ?').run(materia.id_materia!)
    ).toThrow(/FOREIGN KEY constraint failed/);

    // La baja lógica sí preserva histórico sin romper integridad
    expect(materiaService.darDeBaja(materia.id_materia!)).toBe(true);

    const claseOnline = servicioService.obtenerPorCodigo('SRV_CLASE_ONLINE');
    expect(() =>
      compatibilityService.validarCompatibilidad(claseOnline.id_servicio!, 9999)
    ).toThrow(MateriaNotFoundError);
    expect(() =>
      compatibilityService.validarCompatibilidad(9999, materia.id_materia!)
    ).toThrow(ServicioNotFoundError);
  });
});
