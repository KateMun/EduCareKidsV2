import { NextRequest, NextResponse } from 'next/server';
import type { CreateMenorDTO } from '@/core/domain/entities/Menor';
import {
  createMenorAlergenoServices,
  handleMenorAlergenoApiError,
  parsePositiveId,
} from './_helpers';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const { menorService, alergenoService } = createMenorAlergenoServices();
    const params = request.nextUrl.searchParams;

    const page = Math.max(1, Number(params.get('page') ?? '1') || 1);
    const limit = Math.min(100, Math.max(1, Number(params.get('limit') ?? '25') || 25));
    const offset = (page - 1) * limit;

    const rawFamiliaId = params.get('id_familia');
    let idFamilia: number | undefined;
    if (rawFamiliaId !== null && rawFamiliaId !== '') {
      const parsed = parsePositiveId(rawFamiliaId);
      if (!parsed) {
        return NextResponse.json(
          { success: false, error: 'Identificador de familia inválido' },
          { status: 400 }
        );
      }
      idFamilia = parsed;
    }

    const rawActivo = params.get('activo');
    const activo = rawActivo === 'all' ? 'all' : rawActivo === '0' ? 0 : 1;
    const query = params.get('q') ?? undefined;

    const { items, total } = menorService.listarMenores({
      id_familia: idFamilia,
      activo,
      query,
      limit,
      offset,
    });

    const data = items.map((menor) => ({
      ...menor,
      alergenos: menor.id_menor
        ? alergenoService.listarPorMenor(menor.id_menor, activo)
        : [],
    }));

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
    return handleMenorAlergenoApiError(error, 'Error interno al listar menores');
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as CreateMenorDTO;
    const { menorService } = createMenorAlergenoServices();

    const created = menorService.crearMenor(body);
    return NextResponse.json(
      {
        success: true,
        data: {
          ...created,
          alergenos: [],
        },
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    return handleMenorAlergenoApiError(error, 'Error interno al registrar el menor');
  }
}
