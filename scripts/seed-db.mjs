#!/usr/bin/env node
import { DatabaseConnection } from '../src/infrastructure/database/connection.ts';
import { seedInitialData } from '../src/infrastructure/database/seed.ts';

const db = DatabaseConnection.getInstance();
const sede = seedInitialData(db);

console.log(
  `Semilla inicial aplicada en configuracion_sede: [ID ${sede.id_sede}] ${sede.nombre_sede} (${sede.direccion}, radio ${sede.radio_max_km} km, margen ${sede.margen_minutos} min)`
);

DatabaseConnection.resetInstance();
