import { NextRequest, NextResponse } from 'next/server';
import { SedeConfigRepository } from '@/infrastructure/repositories/SedeConfigRepository';
import { SedeConfigService } from '@/core/services/SedeConfigService';
import { GetActiveSedeUseCase } from '@/core/use-cases/GetActiveSedeUseCase';

export const dynamic = 'force-dynamic';

function createSedeService(): SedeConfigService {
  const repository = new SedeConfigRepository();
  return new SedeConfigService(repository);
}

export async function GET(request: NextRequest) {
  try {
    const service = createSedeService();
    const includeAll = request.nextUrl.searchParams.get('all') === 'true';

    if (includeAll) {
      return NextResponse.json({ success: true, data: service.listarTodas() });
    }

    const useCase = new GetActiveSedeUseCase(service);
    const sede = useCase.execute();

    if (!sede) {
      return NextResponse.json(
        { success: false, message: 'No hay sede activa configurada' },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, data: sede });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Error interno al consultar sede';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const service = createSedeService();
    const created = service.crearSede(body);
    return NextResponse.json({ success: true, data: created }, { status: 201 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Datos inválidos para crear sede';
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const id = Number(body?.id_sede);
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json(
        { success: false, error: 'El campo id_sede debe ser un entero positivo' },
        { status: 400 }
      );
    }
    const { id_sede: _ignored, ...updateData } = body;
    const service = createSedeService();
    const updated = service.actualizarConfiguracion(id, updateData);
    return NextResponse.json({ success: true, data: updated });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Error al actualizar sede';
    const status = message.includes('No existe') ? 404 : 400;
    return NextResponse.json({ success: false, error: message }, { status });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const idParam = request.nextUrl.searchParams.get('id');
    const id = Number(idParam);
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json(
        { success: false, error: 'Parámetro id inválido para baja lógica' },
        { status: 400 }
      );
    }
    const service = createSedeService();
    service.darDeBaja(id);
    return NextResponse.json({ success: true, deactivatedId: id });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Error al dar de baja la sede';
    const status = message.includes('no encontrada') ? 404 : 400;
    return NextResponse.json({ success: false, error: message }, { status });
  }
}
