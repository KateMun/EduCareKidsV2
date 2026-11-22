import { NextRequest, NextResponse } from 'next/server';
import type { UpdateMenorDTO } from '@/core/domain/entities/Menor';
import {
  createMenorAlergenoServices,
  handleMenorAlergenoApiError,
  parsePositiveId,
} from '../_helpers';

export const dynamic = 'force-dynamic';

interface RouteContext {
  params: { id: string };
}

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const id = parsePositiveId(context.params.id);
    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Identificador de menor inválido' },
        { status: 400 }
      );
    }

    const { menorService, alergenoService } = createMenorAlergenoServices();
    const menor = menorService.obtenerPorId(id);
    const alergenos = alergenoService.listarPorMenor(id, menor.activo === 0 ? 'all' : 1);

    return NextResponse.json({
      success: true,
      data: {
        ...menor,
        alergenos,
      },
    });
  } catch (error: unknown) {
    return handleMenorAlergenoApiError(error, 'Error interno al consultar la ficha del menor');
  }
}

export async function PUT(request: NextRequest, context: RouteContext) {
  try {
    const id = parsePositiveId(context.params.id);
    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Identificador de menor inválido' },
        { status: 400 }
      );
    }

    const body = (await request.json()) as UpdateMenorDTO;
    const { menorService, alergenoService } = createMenorAlergenoServices();
    const updated = menorService.actualizarMenor(id, body);
    const alergenos = alergenoService.listarPorMenor(id, updated.activo === 0 ? 'all' : 1);

    return NextResponse.json({
      success: true,
      data: {
        ...updated,
        alergenos,
      },
    });
  } catch (error: unknown) {
    return handleMenorAlergenoApiError(error, 'Error interno al actualizar la ficha del menor');
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    const id = parsePositiveId(context.params.id);
    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Identificador de menor inválido' },
        { status: 400 }
      );
    }

    const { menorService } = createMenorAlergenoServices();
    menorService.darDeBaja(id);

    return NextResponse.json({ success: true, deactivatedId: id });
  } catch (error: unknown) {
    return handleMenorAlergenoApiError(error, 'Error interno al dar de baja al menor');
  }
}
