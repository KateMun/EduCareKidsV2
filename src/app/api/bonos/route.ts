import { NextRequest, NextResponse } from 'next/server';
import {
  BonoFamiliaNotFoundError,
  BonoFamiliaService,
  BonoFamiliaValidationError,
} from '@/core/services/BonoFamiliaService';
import { CatalogoBonosService } from '@/core/services/CatalogoBonosService';
import { P03LowBalanceAlertEngine } from '@/core/services/P03LowBalanceAlertEngine';
import { DatabaseConnection } from '@/infrastructure/database/connection';
import { BonoFamiliaRepository } from '@/infrastructure/repositories/BonoFamiliaRepository';
import { CatalogoBonoRepository } from '@/infrastructure/repositories/CatalogoBonoRepository';
import { FamiliaRepository } from '@/infrastructure/repositories/FamiliaRepository';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const idFamiliaParam = request.nextUrl.searchParams.get('id_familia');
    const idFamilia = idFamiliaParam ? Number(idFamiliaParam) : undefined;
    if (idFamiliaParam && (!Number.isInteger(idFamilia) || (idFamilia ?? 0) <= 0)) {
      return NextResponse.json(
        { success: false, error: 'El parámetro id_familia debe ser un entero positivo' },
        { status: 400 }
      );
    }

    const db = DatabaseConnection.getInstance();
    const catRepo = new CatalogoBonoRepository(db);
    new CatalogoBonosService(catRepo).asegurarCatalogoPorDefecto();
    const bonoService = new BonoFamiliaService(
      new BonoFamiliaRepository(db),
      catRepo,
      new FamiliaRepository(db)
    );
    const p03 = new P03LowBalanceAlertEngine(db);

    const bonos = bonoService.listarBonos(
      idFamilia !== undefined ? { id_familia: idFamilia, estado_bono: 'all' } : { estado_bono: 'all' }
    );
    const saldoDisponible =
      idFamilia !== undefined ? bonoService.consultarSaldoDisponible(idFamilia) : null;
    const alertas = p03.listarAlertasAuditoria(idFamilia);

    return NextResponse.json({
      success: true,
      data: bonos,
      saldoDisponible,
      alertas,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Error al consultar bonos familiares';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      id_familia?: number;
      id_catalogo_bono?: number;
    };

    if (!body.id_familia || !body.id_catalogo_bono) {
      return NextResponse.json(
        { success: false, error: 'id_familia e id_catalogo_bono son obligatorios' },
        { status: 400 }
      );
    }

    const db = DatabaseConnection.getInstance();
    const catRepo = new CatalogoBonoRepository(db);
    new CatalogoBonosService(catRepo).asegurarCatalogoPorDefecto();
    const bonoService = new BonoFamiliaService(
      new BonoFamiliaRepository(db),
      catRepo,
      new FamiliaRepository(db)
    );

    const bono = bonoService.adquirirBono({
      id_familia: Number(body.id_familia),
      id_catalogo_bono: Number(body.id_catalogo_bono),
    });
    const saldoDisponible = bonoService.consultarSaldoDisponible(Number(body.id_familia));

    return NextResponse.json(
      { success: true, data: bono, saldoDisponible },
      { status: 201 }
    );
  } catch (error: unknown) {
    if (error instanceof BonoFamiliaNotFoundError) {
      return NextResponse.json({ success: false, error: error.message }, { status: 404 });
    }
    if (error instanceof BonoFamiliaValidationError) {
      return NextResponse.json({ success: false, error: error.message }, { status: 400 });
    }
    const message = error instanceof Error ? error.message : 'Error al adquirir el bono';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
