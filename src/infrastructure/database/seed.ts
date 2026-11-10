import { DatabaseSync } from 'node:sqlite';
import type { SedeConfig } from '../../core/domain/entities/SedeConfig.ts';

export const DEFAULT_SEDE_SEED = {
  nombre_sede: 'Sede Central EduCare Kids',
  direccion: 'Calle Mayor 12, Valencia',
  codigo_postal: '46001',
  ciudad: 'Valencia',
  radio_max_km: 25.0,
  margen_minutos: 20,
  normativa_interna:
    'Normativa interna EduCare Kids: radio presencial máximo de 25 km y margen de desplazamiento vial de 20 minutos.',
  activo: 1,
} as const;

/**
 * Inserta el registro fundacional de configuracion_sede de forma idempotente dentro de una transacción ACID.
 */
export function seedInitialData(db: DatabaseSync): SedeConfig {
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('BEGIN TRANSACTION;');

  try {
    const existing = db
      .prepare('SELECT * FROM configuracion_sede WHERE nombre_sede = ? AND activo = 1 LIMIT 1')
      .get(DEFAULT_SEDE_SEED.nombre_sede) as unknown as SedeConfig | undefined;

    if (existing) {
      db.exec('COMMIT;');
      return existing;
    }

    db.prepare('UPDATE configuracion_sede SET activo = 0, actualizado_en = CURRENT_TIMESTAMP WHERE activo = 1').run();

    const result = db
      .prepare(
        `INSERT INTO configuracion_sede (
          nombre_sede, direccion, codigo_postal, ciudad, radio_max_km, margen_minutos, normativa_interna, activo
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        DEFAULT_SEDE_SEED.nombre_sede,
        DEFAULT_SEDE_SEED.direccion,
        DEFAULT_SEDE_SEED.codigo_postal,
        DEFAULT_SEDE_SEED.ciudad,
        DEFAULT_SEDE_SEED.radio_max_km,
        DEFAULT_SEDE_SEED.margen_minutos,
        DEFAULT_SEDE_SEED.normativa_interna,
        DEFAULT_SEDE_SEED.activo
      );

    const inserted = db
      .prepare('SELECT * FROM configuracion_sede WHERE id_sede = ?')
      .get(Number(result.lastInsertRowid)) as unknown as SedeConfig;

    db.exec('COMMIT;');
    return inserted;
  } catch (error) {
    db.exec('ROLLBACK;');
    throw error;
  }
}
