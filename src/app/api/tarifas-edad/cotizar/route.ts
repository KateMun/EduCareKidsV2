import { NextRequest, NextResponse } from 'next/server';
import {
  createCatalogoTarifasServices,
  handleCatalogoApiError,
  parsePositiveId,
} from '../../servicios/_helpers';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const { pricingEngine } = createCatalogoTarifasServices();
    const params = request.nextUrl.searchParams;

    const rawServicioId = params.get('id_servicio');
    if (!rawServicioId) {
      return NextResponse.json(
        { success: false, error: 'El parámetro id_servicio es obligatorio' },
        { status: 400 }
      );
    }
    const idServicio = parsePositiveId(rawServicioId);
    if (!idServicio) {
      return NextResponse.json(
        { success: false, error: 'Identificador de servicio inválido' },
        { status: 400 }
      );
    }

    const duracionHoras = params.get('horas') ? Number(params.get('horas')) : 1;
    const fechaNacimiento = params.get('fecha_nacimiento');
    const rawMenorId = params.get('id_menor');
    const rawMeses = params.get('edad_meses');

    if (rawMenorId) {
      const idMenor = parsePositiveId(rawMenorId);
      if (!idMenor) {
        return NextResponse.json(
          { success: false, error: 'Identificador de menor inválido' },
          { status: 400 }
        );
      }
      const quote = pricingEngine.cotizarParaMenor({
        id_servicio: idServicio,
        id_menor: idMenor,
        duracionHoras,
      });
      return NextResponse.json({ success: true, data: quote });
    }

    if (fechaNacimiento) {
      const quote = pricingEngine.cotizarPorFechaNacimiento({
        id_servicio: idServicio,
        fecha_nacimiento: fechaNacimiento,
        duracionHoras,
      });
      return NextResponse.json({ success: true, data: quote });
    }

    if (rawMeses !== null && rawMeses !== '') {
      const edadMeses = Number(rawMeses);
      const quote = pricingEngine.cotizarPorEdadMeses({
        id_servicio: idServicio,
        edadMeses,
        duracionHoras,
      });
      return NextResponse.json({ success: true, data: quote });
    }

    return NextResponse.json(
      {
        success: false,
        error: 'Debe indicar id_menor, fecha_nacimiento o edad_meses para cotizar',
      },
      { status: 400 }
    );
  } catch (error: unknown) {
    return handleCatalogoApiError(error, 'Error interno al calcular la tarifa');
  }
}
