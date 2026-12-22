import { BonosClientPage } from '@/components/bonos/BonosClientPage';
import { BonoFamiliaService } from '@/core/services/BonoFamiliaService';
import { CatalogoBonosService } from '@/core/services/CatalogoBonosService';
import { P03LowBalanceAlertEngine } from '@/core/services/P03LowBalanceAlertEngine';
import { DatabaseConnection } from '@/infrastructure/database/connection';
import { BonoFamiliaRepository } from '@/infrastructure/repositories/BonoFamiliaRepository';
import { CatalogoBonoRepository } from '@/infrastructure/repositories/CatalogoBonoRepository';
import { FamiliaRepository } from '@/infrastructure/repositories/FamiliaRepository';

export const dynamic = 'force-dynamic';

export default function BonosPage() {
  const db = DatabaseConnection.getInstance();
  const catRepo = new CatalogoBonoRepository(db);
  const famRepo = new FamiliaRepository(db);
  const bonoRepo = new BonoFamiliaRepository(db);

  const catalogo = new CatalogoBonosService(catRepo).asegurarCatalogoPorDefecto();
  const familias = famRepo.findAll({ activo: 1 });
  const initialIdFamilia = familias[0]?.id_familia ?? null;

  const bonoService = new BonoFamiliaService(bonoRepo, catRepo, famRepo);
  const p03 = new P03LowBalanceAlertEngine(db);

  const initialBonos =
    initialIdFamilia !== null
      ? bonoService.listarBonos({ id_familia: initialIdFamilia, estado_bono: 'all' })
      : [];
  const initialSaldo =
    initialIdFamilia !== null ? bonoService.consultarSaldoDisponible(initialIdFamilia) : 0;
  const initialAlertas =
    initialIdFamilia !== null ? p03.listarAlertasAuditoria(initialIdFamilia) : [];

  return (
    <BonosClientPage
      familias={familias}
      catalogo={catalogo}
      initialIdFamilia={initialIdFamilia}
      initialBonos={initialBonos}
      initialSaldo={initialSaldo}
      initialAlertas={initialAlertas}
    />
  );
}
