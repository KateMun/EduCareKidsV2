import { NextRequest, NextResponse } from 'next/server';
import type { CreateFamiliaDTO } from '@/core/domain/entities/Familia';
import { createFamiliaServices, handleFamiliaApiError } from './_helpers';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const { familiaService, eligibilityService } = createFamiliaServices();
    const params = request.nextUrl.searchParams;

    const page = Math.max(1, Number(params.get('page') ?? '1') || 1);
    const limit = Math.min(100, Math.max(1, Number(params.get('limit') ?? '20') || 20));
    const offset = (page - 1) * limit;

    const rawActivo = params.get('activo');
    const activo = rawActivo === 'all' ? 'all' : rawActivo === '0' ? 0 : 1;
    const query = params.get('q') ?? undefined;

    const { items, total } = familiaService.listarFamilias({
      activo,
      query,
      limit,
      offset,
    });

    const data = items.map((familia) => eligibilityService.enriquecerFamilia(familia));

    return NextResponse.json({
      success: true,
      data,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error: unknown) {
    return handleFamiliaApiError(error, 'Error interno al listar familias');
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as CreateFamiliaDTO;
    const { familiaService, eligibilityService } = createFamiliaServices();

    const created = familiaService.crearFamilia(body);
    const enriched = eligibilityService.enriquecerFamilia(created);

    return NextResponse.json({ success: true, data: enriched }, { status: 201 });
  } catch (error: unknown) {
    return handleFamiliaApiError(error, 'Error interno al crear la familia');
  }
}
