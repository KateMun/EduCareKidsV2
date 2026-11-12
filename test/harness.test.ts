import { describe, expect, it } from 'vitest';
import type { SedeConfig } from '@/core/domain/entities/SedeConfig.ts';

describe('Arnés de Pruebas Vitest + TypeScript (ECK-32 / SUB-102-01)', () => {
  it('configura entorno de test y resuelve tipos estrictos con alias @/core/*', () => {
    const sample: SedeConfig = {
      nombre_sede: 'Sede Prueba',
      direccion: 'Calle Test 1',
      codigo_postal: '46001',
      ciudad: 'Valencia',
      radio_max_km: 25,
      margen_minutos: 20,
      activo: 1,
    };

    expect(process.env.EDUCARE_ENV).toBe('test');
    expect(sample.radio_max_km).toBe(25);
  });
});
