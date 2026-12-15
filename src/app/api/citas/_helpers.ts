import { NextResponse } from 'next/server';
import {
  CitaConflictError,
  CitaNotFoundError,
  CitaService,
  CitaValidationError,
} from '@/core/services/CitaService';
import {
  FamiliaNotFoundError,
  FamiliaService,
} from '@/core/services/FamiliaService';
import {
  FranjaHorariaClosedError,
  FranjaHorariaNotFoundError,
  FranjaHorariaService,
  FranjaHorariaValidationError,
} from '@/core/services/FranjaHorariaService';
import {
  MateriaNotFoundError,
  MateriaService,
  MateriaValidationError,
} from '@/core/services/MateriaService';
import {
  MenorNotFoundError,
  MenorService,
} from '@/core/services/MenorService';
import {
  PricingCalculationEngine,
  PricingValidationError,
} from '@/core/services/PricingEngine';
import {
  ServicioMateriaEligibilityService,
  ServicioMateriaIncompatibleError,
} from '@/core/services/ServicioMateriaEligibilityService';
import {
  ServicioNotFoundError,
  ServicioService,
  ServicioValidationError,
} from '@/core/services/ServicioService';
import { TarifaEdadService } from '@/core/services/TarifaEdadService';
import { VirtualMeetingLinkService } from '@/core/services/VirtualMeetingLinkService';
import { DatabaseConnection } from '@/infrastructure/database/connection';
import { CitaRepository } from '@/infrastructure/repositories/CitaRepository';
import { FamiliaRepository } from '@/infrastructure/repositories/FamiliaRepository';
import { FranjaHorariaRepository } from '@/infrastructure/repositories/FranjaHorariaRepository';
import { MateriaRepository } from '@/infrastructure/repositories/MateriaRepository';
import { MenorRepository } from '@/infrastructure/repositories/MenorRepository';
import { ServicioRepository } from '@/infrastructure/repositories/ServicioRepository';
import { TarifaEdadRepository } from '@/infrastructure/repositories/TarifaEdadRepository';

export function createAgendaServices() {
  const db = DatabaseConnection.getInstance();
  const citaRepo = new CitaRepository(db);
  const franjaRepo = new FranjaHorariaRepository(db);
  const familiaRepo = new FamiliaRepository(db);
  const menorRepo = new MenorRepository(db);
  const servicioRepo = new ServicioRepository(db);
  const tarifaRepo = new TarifaEdadRepository(db);
  const materiaRepo = new MateriaRepository(db);

  return {
    db,
    citaService: new CitaService(citaRepo, familiaRepo, menorRepo, servicioRepo),
    franjaService: new FranjaHorariaService(franjaRepo),
    familiaService: new FamiliaService(familiaRepo),
    menorService: new MenorService(menorRepo, familiaRepo),
    servicioService: new ServicioService(servicioRepo),
    tarifaService: new TarifaEdadService(tarifaRepo, servicioRepo),
    materiaService: new MateriaService(materiaRepo),
    compatibilityService: new ServicioMateriaEligibilityService(servicioRepo, materiaRepo),
    pricingEngine: new PricingCalculationEngine(servicioRepo, tarifaRepo, menorRepo),
    meetingLinkService: new VirtualMeetingLinkService(citaRepo, servicioRepo),
  };
}

export function ensureAgendaBaseInicializada() {
  const services = createAgendaServices();
  services.franjaService.inicializarTurnosPorDefecto();
  const servicios = services.servicioService.inicializarCatalogoBase();
  for (const s of servicios) {
    if (s.id_servicio) {
      services.tarifaService.inicializarTramosPorDefecto(s.id_servicio);
    }
  }
  services.materiaService.inicializarCatalogoBase();
  return services;
}

export function parsePositiveId(rawId: string): number | null {
  if (!/^\d+$/.test(rawId)) {
    return null;
  }
  const num = Number(rawId);
  return Number.isInteger(num) && num > 0 ? num : null;
}

export function handleAgendaApiError(error: unknown, fallbackMessage: string) {
  if (error instanceof CitaConflictError) {
    return NextResponse.json(
      { success: false, code: error.code, error: error.message },
      { status: 409 }
    );
  }

  if (
    error instanceof CitaNotFoundError ||
    error instanceof FranjaHorariaNotFoundError ||
    error instanceof FamiliaNotFoundError ||
    error instanceof MenorNotFoundError ||
    error instanceof ServicioNotFoundError ||
    error instanceof MateriaNotFoundError
  ) {
    return NextResponse.json({ success: false, error: error.message }, { status: 404 });
  }

  if (error instanceof SyntaxError) {
    return NextResponse.json({ success: false, error: 'Cuerpo JSON malformado' }, { status: 400 });
  }

  if (
    error instanceof CitaValidationError ||
    error instanceof FranjaHorariaValidationError ||
    error instanceof FranjaHorariaClosedError ||
    error instanceof ServicioValidationError ||
    error instanceof MateriaValidationError ||
    error instanceof ServicioMateriaIncompatibleError ||
    error instanceof PricingValidationError
  ) {
    return NextResponse.json({ success: false, error: error.message }, { status: 400 });
  }

  if (error instanceof Error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: false, error: fallbackMessage }, { status: 500 });
}
