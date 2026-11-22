import Link from 'next/link';
import type { FamiliaConElegibilidad } from '@/core/services/DistanceEligibilityService';
import { Badge } from '@/components/ui/Badge';

interface FamiliaCardProps {
  familia: FamiliaConElegibilidad;
  onEdit: (familia: FamiliaConElegibilidad) => void;
  onDeactivate: (id: number) => void;
}

export function FamiliaCard({ familia, onEdit, onDeactivate }: FamiliaCardProps) {
  const { elegibilidad } = familia;
  const isActive = familia.activo === 1;

  return (
    <article className="card" style={{ display: 'grid', gap: '0.65rem', opacity: isActive ? 1 : 0.7 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.75rem', flexWrap: 'wrap' }}>
        <div>
          <h3 style={{ fontSize: '1.05rem' }}>
            {familia.apellidos_titular}, {familia.nombre_titular}
          </h3>
          <p style={{ fontSize: '0.85rem', color: 'var(--muted)' }}>
            DNI/NIE: {familia.dni_nie} · {familia.email} · {familia.telefono}
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
          <Badge
            variant={elegibilidad.apto_presencial ? 'success' : 'warning'}
            label={
              elegibilidad.apto_presencial
                ? `Apto Presencial (<=${elegibilidad.radio_max_km} km)`
                : `Solo Online/Asíncrono (>${elegibilidad.radio_max_km} km)`
            }
          />
          {!isActive && <Badge variant="warning" label="Inactiva" />}
        </div>
      </div>

      <p style={{ fontSize: '0.9rem' }}>
        {familia.direccion_postal} · {familia.codigo_postal} {familia.ciudad} ({familia.distancia_sede_km} km)
      </p>
      <p style={{ fontSize: '0.82rem', color: 'var(--muted)' }}>{elegibilidad.mensaje}</p>

      {isActive && familia.id_familia && (
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.25rem' }}>
          <Link
            href={`/menores?id_familia=${familia.id_familia}`}
            className="btn btn-primary"
            style={{ textDecoration: 'none' }}
          >
            Ver menores y alérgenos
          </Link>
          <button type="button" className="btn btn-secondary" onClick={() => onEdit(familia)}>
            Editar
          </button>
          <button type="button" className="btn btn-danger" onClick={() => onDeactivate(familia.id_familia!)}>
            Dar de baja
          </button>
        </div>
      )}
    </article>
  );
}
