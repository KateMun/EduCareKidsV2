import { NextRequest, NextResponse } from 'next/server';
import type { CreateAlergenoDTO, GravedadAlergeno } from '@/core/domain/entities/Alergeno';
import {
  createMenorAlergenoServices,
  handleMenorAlergenoApiError,
  parsePositiveId,
} from '../menores/_helpers';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const { alergenoService } = createMenorAlergenoServices();
    const params = request.nextUrl.searchParams;

    const rawMenorId = params.get('id_menor');
    let idMenor: number | undefined;
    if (rawMenorId !== null && rawMenorId !== '') {
      const parsed = parsePositiveId(rawMenorId);
      if (!parsed) {
        return NextResponse.json(
          { success: false, error: 'Identificador de menor inválido' },
          { status: 400 }
        );
      }
      idMenor = parsed;
    }

    const rawActivo = params.get('activo');
    const activo = rawActivo === 'all' ? 'all' : rawActivo === '0' ? 0 : 1;
    const gravedad = (params.get('gravedad')?.toUpperCase() || undefined) as
      | GravedadAlergeno
      | undefined;

    const data =
      idMenor !== undefined
        ? alergenoService.listarPorMenor(idMenor, activo)
        : alergenoService.listarAlergenos({ gravedad, activo });

    return NextResponse.json({ success: true, data });
  } catch (error: unknown) {
    return handleMenorAlergenoApiError(error, 'Error interno al listar alérgenos');
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as CreateAlergenoDTO;
    const { alergenoService } = createMenorAlergenoServices();

    const created = alergenoService.crearAlergeno(body);
    return NextResponse.json({ success: true, data: created }, { status: 201 });
  } catch (error: unknown) {
    return handleMenorAlergenoApiError(error, 'Error interno al registrar el alérgeno');
  }
}
