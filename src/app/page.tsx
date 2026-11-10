import { SedeConfigRepository } from '@/infrastructure/repositories/SedeConfigRepository';
import { SedeConfigService } from '@/core/services/SedeConfigService';
import { GetActiveSedeUseCase } from '@/core/use-cases/GetActiveSedeUseCase';
import { SedeConfigCard } from '@/components/sede/SedeConfigCard';

export const dynamic = 'force-dynamic';

export default function HomePage() {
  const sedeRepo = new SedeConfigRepository();
  const sedeService = new SedeConfigService(sedeRepo);
  const getActiveSede = new GetActiveSedeUseCase(sedeService);
  const sedeActiva = getActiveSede.execute();

  return (
    <section style={{ display: 'grid', gap: '1.5rem' }}>
      <div className="card">
        <h1 style={{ fontSize: '1.5rem', marginBottom: '0.5rem' }}>
          EduCare Kids — Arquitectura Base en 3 Capas
        </h1>
        <p style={{ color: 'var(--muted)' }}>
          Plataforma de gestión infantil y pedagógica sobre Next.js, lógica de dominio en TypeScript
          y persistencia relacional SQLite en Tercera Forma Normal (17 tablas).
        </p>
      </div>

      <SedeConfigCard sede={sedeActiva} />
    </section>
  );
}
