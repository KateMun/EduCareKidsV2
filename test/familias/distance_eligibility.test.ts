import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { DatabaseSync } from 'node:sqlite';
import { DistanceEligibilityService } from '@/core/services/DistanceEligibilityService.ts';
import { FamiliaService } from '@/core/services/FamiliaService.ts';
import { SedeConfigService } from '@/core/services/SedeConfigService.ts';
import { FamiliaRepository } from '@/infrastructure/repositories/FamiliaRepository.ts';
import { SedeConfigRepository } from '@/infrastructure/repositories/SedeConfigRepository.ts';
import { closeTestDatabase, createTestDatabase } from '../helpers/testDatabase.ts';

describe('Validación Estática de Distancia vs Sede Central (ECK-40 / SUB-201-02)', () => {
  let db: DatabaseSync;
  let sedeService: SedeConfigService;
  let familiaService: FamiliaService;
  let eligibilityService: DistanceEligibilityService;

  beforeEach(() => {
    db = createTestDatabase({ seed: true });
    const sedeRepo = new SedeConfigRepository(db);
    sedeService = new SedeConfigService(sedeRepo);
    familiaService = new FamiliaService(new FamiliaRepository(db));
    eligibilityService = new DistanceEligibilityService(sedeRepo);
  });

  afterEach(() => {
    closeTestDatabase(db);
  });

  it('autoriza el abanico completo presencial y remoto para un domicilio a 12 km (<= 25 km)', () => {
    const familia = familiaService.crearFamilia({
      nombre_titular: 'Lucía',
      apellidos_titular: 'Gómez',
      dni_nie: '11223344Z',
      email: 'lucia12@test.es',
      telefono: '600111222',
      direccion_postal: 'Calle 12km',
      codigo_postal: '46900',
      distancia_sede_km: 12.0,
    });

    const enriquecida = eligibilityService.enriquecerFamilia(familia);
    expect(enriquecida.elegibilidad.apto_presencial).toBe(true);
    expect(enriquecida.elegibilidad.radio_max_km).toBe(25);
    expect(enriquecida.elegibilidad.modalidades_bloqueadas).toEqual([]);
    expect(enriquecida.elegibilidad.modalidades_permitidas).toContain('NINERA_DOMICILIO');
    expect(enriquecida.elegibilidad.modalidades_permitidas).toContain('TUTORIA_ASINCRONA');
  });

  it('bloquea servicios presenciales para domicilio a 28 km (> 25 km) y restringe a online/asíncrono', () => {
    const familia = familiaService.crearFamilia({
      nombre_titular: 'Marcos',
      apellidos_titular: 'Vidal',
      dni_nie: '55667788R',
      email: 'marcos28@test.es',
      telefono: '600333444',
      direccion_postal: 'Carretera 28km',
      codigo_postal: '46400',
      distancia_sede_km: 28.0,
    });

    const enriquecida = eligibilityService.enriquecerFamilia(familia);
    expect(enriquecida.elegibilidad.apto_presencial).toBe(false);
    expect(enriquecida.elegibilidad.modalidades_bloqueadas).toContain('NINERA_DOMICILIO');
    expect(enriquecida.elegibilidad.modalidades_permitidas).toEqual([
      'CLASES_ONLINE',
      'TUTORIA_ASINCRONA',
    ]);
    expect(enriquecida.elegibilidad.mensaje).toMatch(/supera el radio máximo presencial de 25 km/);
  });

  it('respeta el límite exacto de 25.0 km y reacciona dinámicamente si cambia la sede en CRUD 15', () => {
    expect(eligibilityService.evaluarDistancia(25.0).apto_presencial).toBe(true);
    expect(eligibilityService.evaluarDistancia(25.01).apto_presencial).toBe(false);

    const sedeActiva = sedeService.obtenerConfiguracionActiva();
    sedeService.actualizarConfiguracion(sedeActiva.id_sede!, { radio_max_km: 15.0 });

    const res20 = eligibilityService.evaluarDistancia(20.0);
    expect(res20.radio_max_km).toBe(15.0);
    expect(res20.apto_presencial).toBe(false);
  });
});
