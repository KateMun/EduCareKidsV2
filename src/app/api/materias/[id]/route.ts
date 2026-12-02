import { NextRequest, NextResponse } from 'next/server';
import type { UpdateMateriaDTO } from '@/core/domain/entities/Materia';
import {
  createCatalogoTarifasServices,
  handleCatalogoApiError,
  parsePositiveId,
  safeRevalidateCatalogoTags,
} from '../../servicios/_helpers';

export const dynamic = 'force-dynamic';

interface RouteContext {
  params: { id: string };
}

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const id = parsePositiveId(context.params.id);
    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Identificador de materia inválido' },
        { status: 400 }
      );
    }

    const { materiaService } = createCatalogoTarifasServices();
    const materia = materiaService.obtenerPorId(id);

    return NextResponse.json({ success: true, data: materia });
  } catch (error: unknown) {
    return handleCatalogoApiError(error, 'Error interno al consultar la asignatura');
  }
}

export async function PUT(request: NextRequest, context: RouteContext) {
  try {
    const id = parsePositiveId(context.params.id);
    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Identificador de materia inválido' },
        { status: 400 }
      );
    }

    const body = (await request.json()) as UpdateMateriaDTO;
    const { materiaService } = createCatalogoTarifasServices();
    const updated = materiaService.actualizarMateria(id, body);
    safeRevalidateCatalogoTags();

    return NextResponse.json({ success: true, data: updated });
  } catch (error: unknown) {
    return handleCatalogoApiError(error, 'Error interno al actualizar la asignatura');
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    const id = parsePositiveId(context.params.id);
    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Identificador de materia inválido' },
        { status: 400 }
      );
    }

    const { materiaService } = createCatalogoTarifasServices();
    materiaService.darDeBaja(id);
    safeRevalidateCatalogoTags();

    return NextResponse.json({ success: true, deactivatedId: id });
  } catch (error: unknown) {
    return handleCatalogoApiError(error, 'Error interno al dar de baja la asignatura');
  }
}
