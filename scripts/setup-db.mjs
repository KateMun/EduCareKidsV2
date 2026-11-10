#!/usr/bin/env node
import fs from 'node:fs';
import { DatabaseConnection } from '../src/infrastructure/database/connection.ts';

const dbPath = DatabaseConnection.resolveDefaultDbPath();

if (fs.existsSync(dbPath)) {
  fs.unlinkSync(dbPath);
}

const db = DatabaseConnection.getInstance(dbPath);
const tables = db
  .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name;")
  .all();

console.log(`Base de datos 3FN regenerada en: ${dbPath}`);
console.log(`Tablas físicas creadas (${tables.length}): ${tables.map((t) => t.name).join(', ')}`);

DatabaseConnection.resetInstance();
