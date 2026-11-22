import { FamiliaService } from '@/core/services/FamiliaService';
import { FamiliaRepository } from '@/infrastructure/repositories/FamiliaRepository';
import { ExpedienteFamiliarClient } from '@/components/menores/ExpedienteFamiliarClient';

export const dynamic = 'force-dynamic';

interface MenoresPageProps {
  searchParams?: { id_familia?: string };
}

export default function MenoresPage({ searchParams }: MenoresPageProps) {
  const familiaService = new FamiliaService(new FamiliaRepository());
  const { items: familias } = familiaService.listarFamilias({ activo: 1, limit: 100 });

  const rawFamilia = searchParams?.id_familia;
  const parsedId = rawFamilia && /^\d+$/.test(rawFamilia) ? Number(rawFamilia) : undefined;

  return (
    <section style={{ display: 'grid', gap: '1.25rem' }}>
      <div className="card">
        <h1 style={{ fontSize: '1.4rem', marginBottom: '0.35rem' }}>
          Expedientes de Menores y Alérgenos Clínicos (M01 - CRUD 02 y 03)
        </h1>
        <p style={{ color: 'var(--muted)', fontSize: '0.92rem' }}>
          Gestión de hijos vinculados a titulares familiares con cálculo dinámico de franja etaria
          (0-2 años +30%, 3-5 años +15%, &gt;5 años +0%) y catálogo relacional de alergias y pautas
          médicas de urgencia.
        </p>
      </div>

      <ExpedienteFamiliarClient familias={familias} initialFamiliaId={parsedId} />
    </section>
  );
}
