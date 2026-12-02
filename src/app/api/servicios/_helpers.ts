import { revalidateTag } from 'next/cache';
import { NextResponse } from 'next/server';
import {
  MateriaConflictError,
  MateriaNotFoundError,
  MateriaService,
  MateriaValidationError,
} from '@/core/services/MateriaService';
import { MenorNotFoundError } from '@/core/services/MenorService';
import {
  PricingCalculationEngine,
  PricingValidationError,
} from '@/core/services/PricingEngine';
import {
  ServicioConflictError,
  ServicioNotFoundError,
  ServicioService,
  ServicioValidationError,
} from '@/core/services/ServicioService';
import {
  ServicioMateriaEligibilityService,
  ServicioMateriaIncompatibleError,
} from '@/core/services/ServicioMateriaEligibilityService';
import {
  TarifaEdadConflictError,
  TarifaEdadNotFoundError,
  TarifaEdadService,
  TarifaEdadValidationError,
} from '@/core/services/TarifaEdadService';
import { MateriaRepository } from '@/infrastructure/repositories/MateriaRepository';
import { MenorRepository } from '@/infrastructure/repositories/MenorRepository';
import { ServicioRepository } from '@/infrastructure/repositories/ServicioRepository';
import { TarifaEdadRepository } from '@/infrastructure/repositories/TarifaEdadRepository';

export function createCatalogoTarifasServices() {
  const servicioRepo = new ServicioRepository();
  const tarifaRepo = new TarifaEdadRepository();
  const menorRepo = new MenorRepository();
  const materiaRepo = new MateriaRepository();

  return {
    servicioService: new ServicioService(servicioRepo),
    tarifaService: new TarifaEdadService(tarifaRepo, servicioRepo),
    materiaService: new MateriaService(materiaRepo),
    compatibilityService: new ServicioMateriaEligibilityService(servicioRepo, materiaRepo),
    pricingEngine: new PricingCalculationEngine(servicioRepo, tarifaRepo, menorRepo),
  };
}

export function ensureCatalogoInicializado() {
  const { servicioService, tarifaService, materiaService } = createCatalogoTarifasServices();
  const servicios = servicioService.inicializarCatalogoBase();
  for (const servicio of servicios) {
    if (servicio.id_servicio) {
      tarifaService.inicializarTramosPorDefecto(servicio.id_servicio);
    }
  }
  const materias = materiaService.inicializarCatalogoBase();
  return { servicioService, tarifaService, materiaService, materias };
}

export function safeRevalidateCatalogoTags() {
  try {
    revalidateTag('catalogo-servicios');
    revalidateTag('catalogo-materias');
    revalidateTag('tarifas-edad');
  } catch {
    // Ejecución fuera del store de Next.js (p. ej. pruebas directas en Vitest)
  }
}

export function parsePositiveId(rawId: string): number | null {
  if (!/^\d+$/.test(rawId)) {
    return null;
  }
  const num = Number(rawId);
  return Number.isInteger(num) && num > 0 ? num : null;
}

export function handleCatalogoApiError(error: unknown, fallbackMessage: string) {
  if (
    error instanceof ServicioNotFoundError ||
    error instanceof TarifaEdadNotFoundError ||
    error instanceof MenorNotFoundError ||
    error instanceof MateriaNotFoundError
  ) {
    return NextResponse.json({ success: false, error: error.message }, { status: 404 });
  }

  if (
    error instanceof ServicioConflictError ||
    error instanceof TarifaEdadConflictError ||
    error instanceof MateriaConflictError
  ) {
    return NextResponse.json({ success: false, error: error.message }, { status: 409 });
  }

  if (error instanceof SyntaxError) {
    return NextResponse.json({ success: false, error: 'Cuerpo JSON malformado' }, { status: 400 });
  }

  if (
    error instanceof ServicioValidationError ||
    error instanceof TarifaEdadValidationError ||
    error instanceof PricingValidationError ||
    error instanceof MateriaValidationError ||
    error instanceof ServicioMateriaIncompatibleError
  ) {
    return NextResponse.json({ success: false, error: error.message }, { status: 400 });
  }

  if (error instanceof Error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: false, error: fallbackMessage }, { status: 500 });
}
