import type { SedeConfig } from '@/core/domain/entities/SedeConfig';
import { Badge } from '@/components/ui/Badge';

interface SedeConfigCardProps {
  sede: SedeConfig | null;
}

export function SedeConfigCard({ sede }: SedeConfigCardProps) {
  if (!sede) {
    return (
      <div className="card">
        <h2 style={{ fontSize: '1.125rem', marginBottom: '0.5rem' }}>
          Configuración de Sede Central (CRUD 15)
        </h2>
        <p style={{ color: 'var(--muted)' }}>
          No hay sede activa sembrada. Ejecuta <code>npm run db:setup</code> y{' '}
          <code>npm run db:seed</code>.
        </p>
      </div>
    );
  }

  return (
    <div className="card" style={{ display: 'grid', gap: '0.75rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2 style={{ fontSize: '1.125rem' }}>{sede.nombre_sede}</h2>
        <Badge label={`Radio máx: ${sede.radio_max_km} km`} />
      </div>
      <p style={{ color: 'var(--muted)' }}>
        {sede.direccion} · {sede.codigo_postal} {sede.ciudad}
      </p>
      <p style={{ fontSize: '0.9rem' }}>
        <strong>Margen de desplazamiento vial:</strong> {sede.margen_minutos} min previos/posteriores
      </p>
      {sede.normativa_interna && (
        <p style={{ fontSize: '0.875rem', color: 'var(--muted)' }}>{sede.normativa_interna}</p>
      )}
    </div>
  );
}
