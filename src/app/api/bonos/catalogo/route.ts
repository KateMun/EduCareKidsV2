import { NextResponse } from 'next/server';
import { CatalogoBonosService } from '@/core/services/CatalogoBonosService';
import { DatabaseConnection } from '@/infrastructure/database/connection';
import { CatalogoBonoRepository } from '@/infrastructure/repositories/CatalogoBonoRepository';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const db = DatabaseConnection.getInstance();
    const service = new CatalogoBonosService(new CatalogoBonoRepository(db));
    const bonos = service.asegurarCatalogoPorDefecto();
    return NextResponse.json({ success: true, data: bonos });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Error al cargar el catálogo de bonos';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
