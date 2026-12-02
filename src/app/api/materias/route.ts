import { NextRequest, NextResponse } from 'next/server';
import type { CreateMateriaDTO, EtapaEducativa } from '@/core/domain/entities/Materia';
import {
  createCatalogoTarifasServices,
  ensureCatalogoInicializado,
  handleCatalogoApiError,
  parsePositiveId,
  safeRevalidateCatalogoTags,
} from '../servicios/_helpers';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const initIfEmpty = params.get('init') !== 'false';
    const { materiaService, compatibilityService } = initIfEmpty
      ? (() => {
          ensureCatalogoInicializado();
          return createCatalogoTarifasServices();
        })()
      : createCatalogoTarifasServices();

    const rawServicioId = params.get('id_servicio');
    if (rawServicioId !== null && rawServicioId !== '') {
      const idServicio = parsePositiveId(rawServicioId);
      if (!idServicio) {
        return NextResponse.json(
          { success: false, error: 'Identificador de servicio inválido' },
          { status: 400 }
        );
      }
      const result = compatibilityService.listarMateriasCompatiblesPorServicio(idServicio);
      return NextResponse.json({
        success: true,
        admiteMaterias: result.admiteMaterias,
        servicio: result.servicio,
        data: result.materias,
        total: result.materias.length,
      });
    }

    const rawEtapa = params.get('etapa')?.toUpperCase();
    const etapa = rawEtapa && rawEtapa !== 'ALL' && rawEtapa !== 'TODAS' ? (rawEtapa as EtapaEducativa) : 'ALL';
    const rawActivo = params.get('activo');
    const activo = rawActivo === 'all' ? 'all' : rawActivo === '0' ? 0 : 1;
    const query = params.get('q') ?? undefined;

    const { items, total } = materiaService.listarMaterias({
      etapa_educativa: etapa,
      activo,
      query,
      limit: 200,
    });

    return NextResponse.json({
      success: true,
      data: items,
      total,
    });
  } catch (error: unknown) {
    return handleCatalogoApiError(error, 'Error interno al listar asignaturas');
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as CreateMateriaDTO;
    const { materiaService } = createCatalogoTarifasServices();

    const created = materiaService.crearMateria(body);
    safeRevalidateCatalogoTags();

    return NextResponse.json({ success: true, data: created }, { status: 201 });
  } catch (error: unknown) {
    return handleCatalogoApiError(error, 'Error interno al crear la asignatura');
  }
}
