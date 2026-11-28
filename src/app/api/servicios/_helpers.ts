import { NextResponse } from 'next/server';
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
  TarifaEdadConflictError,
  TarifaEdadNotFoundError,
  TarifaEdadService,
  TarifaEdadValidationError,
} from '@/core/services/TarifaEdadService';
import { MenorRepository } from '@/infrastructure/repositories/MenorRepository';
import { ServicioRepository } from '@/infrastructure/repositories/ServicioRepository';
import { TarifaEdadRepository } from '@/infrastructure/repositories/TarifaEdadRepository';

export function createCatalogoTarifasServices() {
  const servicioRepo = new ServicioRepository();
  const tarifaRepo = new TarifaEdadRepository();
  const menorRepo = new MenorRepository();

  return {
    servicioService: new ServicioService(servicioRepo),
    tarifaService: new TarifaEdadService(tarifaRepo, servicioRepo),
    pricingEngine: new PricingCalculationEngine(servicioRepo, tarifaRepo, menorRepo),
  };
}

export function ensureCatalogoInicializado() {
  const { servicioService, tarifaService } = createCatalogoTarifasServices();
  const servicios = servicioService.inicializarCatalogoBase();
  for (const servicio of servicios) {
    if (servicio.id_servicio) {
      tarifaService.inicializarTramosPorDefecto(servicio.id_servicio);
    }
  }
  return { servicioService, tarifaService };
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
    error instanceof MenorNotFoundError
  ) {
    return NextResponse.json({ success: false, error: error.message }, { status: 404 });
  }

  if (error instanceof ServicioConflictError || error instanceof TarifaEdadConflictError) {
    return NextResponse.json({ success: false, error: error.message }, { status: 409 });
  }

  if (error instanceof SyntaxError) {
    return NextResponse.json({ success: false, error: 'Cuerpo JSON malformado' }, { status: 400 });
  }

  if (
    error instanceof ServicioValidationError ||
    error instanceof TarifaEdadValidationError ||
    error instanceof PricingValidationError
  ) {
    return NextResponse.json({ success: false, error: error.message }, { status: 400 });
  }

  if (error instanceof Error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: false, error: fallbackMessage }, { status: 500 });
}
