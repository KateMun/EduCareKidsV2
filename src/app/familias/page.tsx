import { GetActiveSedeUseCase } from '@/core/use-cases/GetActiveSedeUseCase';
import { SedeConfigService } from '@/core/services/SedeConfigService';
import { SedeConfigRepository } from '@/infrastructure/repositories/SedeConfigRepository';
import { FamiliaList } from '@/components/familias/FamiliaList';

export const dynamic = 'force-dynamic';

export default function FamiliasPage() {
  const sedeService = new SedeConfigService(new SedeConfigRepository());
  const sedeActiva = new GetActiveSedeUseCase(sedeService).execute();
  const radioMaxKm = sedeActiva?.radio_max_km ?? 25;

  return (
    <section style={{ display: 'grid', gap: '1.25rem' }}>
      <div className="card">
        <h1 style={{ fontSize: '1.4rem', marginBottom: '0.35rem' }}>
          Gestión de Familias Titulares (M01 - CRUD 01)
        </h1>
        <p style={{ color: 'var(--muted)', fontSize: '0.92rem' }}>
          Alta, edición y baja lógica de titulares familiares con validación estática de cobertura
          presencial respecto al radio máximo de sede ({radioMaxKm} km).
        </p>
      </div>

      <FamiliaList radioMaxKm={radioMaxKm} />
    </section>
  );
}
