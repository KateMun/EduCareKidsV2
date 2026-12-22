import { describe, expect, it } from 'vitest';
import { BonoFamiliaService } from '../../src/core/services/BonoFamiliaService.ts';
import { CatalogoBonosService } from '../../src/core/services/CatalogoBonosService.ts';
import { P02BonoDebitEngine } from '../../src/core/services/P02BonoDebitEngine.ts';
import { P03LowBalanceAlertEngine } from '../../src/core/services/P03LowBalanceAlertEngine.ts';
import { BonoFamiliaRepository } from '../../src/infrastructure/repositories/BonoFamiliaRepository.ts';
import { CatalogoBonoRepository } from '../../src/infrastructure/repositories/CatalogoBonoRepository.ts';
import { FamiliaRepository } from '../../src/infrastructure/repositories/FamiliaRepository.ts';
import { closeTestDatabase, createTestDatabase } from '../helpers/testDatabase.ts';

describe('Flujo UI/API Monedero Familiar (SUB-501-05 / ECK-76 & ECK-19)', () => {
  it('permite recargar paquete, consumir horas con P02 y disparar banner/auditoría P03 <= 2h', () => {
    const db = createTestDatabase();
    try {
      const famRepo = new FamiliaRepository(db);
      const catRepo = new CatalogoBonoRepository(db);
      const bonoRepo = new BonoFamiliaRepository(db);

      const familia = famRepo.create({
        nombre_titular: 'Marcos',
        apellidos_titular: 'Serrano',
        dni_nie: '56789012E',
        email: 'marcos.ui@example.com',
        telefono: '633444555',
        direccion_postal: 'Gran Vía 22',
        codigo_postal: '46005',
        distancia_sede_km: 5.5,
      });

      const catalogo = new CatalogoBonosService(catRepo).asegurarCatalogoPorDefecto();
      const bonoService = new BonoFamiliaService(bonoRepo, catRepo, famRepo);
      const p02 = new P02BonoDebitEngine(db);
      const p03 = new P03LowBalanceAlertEngine(db);

      // Compra paquete 5h (-5%)
      const bono = bonoService.adquirirBono({
        id_familia: familia.id_familia!,
        id_catalogo_bono: catalogo[0]!.id_catalogo_bono!,
      });
      expect(bonoService.consultarSaldoDisponible(familia.id_familia!)).toBe(5);

      // Consumo de 3.5h -> deja 1.5h (<= 2h) y dispara alerta P03
      const debit = p02.descontarHoras({
        id_familia: familia.id_familia!,
        duracion_horas: 3.5,
      });
      const alerta = p03.evaluarYAlertar(debit.bonoActualizado);

      expect(debit.saldoNuevo).toBe(1.5);
      expect(alerta.alertaEmitida).toBe(true);
      expect(p03.listarAlertasAuditoria(familia.id_familia!)).toHaveLength(1);
    } finally {
      closeTestDatabase(db);
    }
  });
});
