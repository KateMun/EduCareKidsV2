import { NextRequest, NextResponse } from 'next/server';
import type { UpdateAlergenoDTO } from '@/core/domain/entities/Alergeno';
import {
  createMenorAlergenoServices,
  handleMenorAlergenoApiError,
  parsePositiveId,
} from '../../menores/_helpers';

export const dynamic = 'force-dynamic';

interface RouteContext {
  params: { id: string };
}

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const id = parsePositiveId(context.params.id);
    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Identificador de alérgeno inválido' },
        { status: 400 }
      );
    }

    const { alergenoService } = createMenorAlergenoServices();
    const alergeno = alergenoService.obtenerPorId(id);

    return NextResponse.json({ success: true, data: alergeno });
  } catch (error: unknown) {
    return handleMenorAlergenoApiError(error, 'Error interno al consultar el alérgeno');
  }
}

export async function PUT(request: NextRequest, context: RouteContext) {
  try {
    const id = parsePositiveId(context.params.id);
    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Identificador de alérgeno inválido' },
        { status: 400 }
      );
    }

    const body = (await request.json()) as UpdateAlergenoDTO;
    const { alergenoService } = createMenorAlergenoServices();
    const updated = alergenoService.actualizarAlergeno(id, body);

    return NextResponse.json({ success: true, data: updated });
  } catch (error: unknown) {
    return handleMenorAlergenoApiError(error, 'Error interno al actualizar el alérgeno');
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    const id = parsePositiveId(context.params.id);
    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Identificador de alérgeno inválido' },
        { status: 400 }
      );
    }

    const { alergenoService } = createMenorAlergenoServices();
    alergenoService.darDeBaja(id);

    return NextResponse.json({ success: true, deactivatedId: id });
  } catch (error: unknown) {
    return handleMenorAlergenoApiError(error, 'Error interno al dar de baja el alérgeno');
  }
}
