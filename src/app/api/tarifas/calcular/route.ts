import { NextRequest, NextResponse } from 'next/server';
import {
  createCatalogoTarifasServices,
  handleCatalogoApiError,
} from '../../servicios/_helpers';

export const dynamic = 'force-dynamic';

interface CalcularTarifaRequestBody {
  id_servicio?: number;
  fecha_nacimiento_menor?: string;
  fecha_nacimiento?: string;
  id_menor?: number;
  edad_meses?: number;
  id_materia?: number | null;
  horas?: number;
  referenceDate?: string;
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as CalcularTarifaRequestBody;
    const { pricingEngine, compatibilityService } = createCatalogoTarifasServices();

    const idServicio = Number(body.id_servicio);
    if (!Number.isInteger(idServicio) || idServicio <= 0) {
      return NextResponse.json(
        { success: false, error: 'El campo id_servicio es obligatorio y debe ser un entero positivo' },
        { status: 400 }
      );
    }

    const compat = compatibilityService.validarCompatibilidad(idServicio, body.id_materia);
    const duracionHoras = body.horas ? Number(body.horas) : 1;
    const birthDate = body.fecha_nacimiento_menor ?? body.fecha_nacimiento;

    let quote;
    if (body.id_menor !== undefined && body.id_menor !== null) {
      quote = pricingEngine.cotizarParaMenor({
        id_servicio: idServicio,
        id_menor: Number(body.id_menor),
        duracionHoras,
        referenceDate: body.referenceDate,
      });
    } else if (typeof birthDate === 'string' && birthDate.trim().length > 0) {
      quote = pricingEngine.cotizarPorFechaNacimiento({
        id_servicio: idServicio,
        fecha_nacimiento: birthDate.trim(),
        duracionHoras,
        referenceDate: body.referenceDate,
      });
    } else if (body.edad_meses !== undefined && body.edad_meses !== null) {
      quote = pricingEngine.cotizarPorEdadMeses({
        id_servicio: idServicio,
        edadMeses: Number(body.edad_meses),
        duracionHoras,
      });
    } else {
      return NextResponse.json(
        {
          success: false,
          error:
            'Debe enviar fecha_nacimiento_menor, id_menor o edad_meses para calcular la tarifa',
        },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      data: {
        ...quote,
        materia: compat.materia,
        admiteMaterias: compat.admiteMaterias,
      },
    });
  } catch (error: unknown) {
    return handleCatalogoApiError(error, 'Error interno al calcular la tarifa dinámica');
  }
}
