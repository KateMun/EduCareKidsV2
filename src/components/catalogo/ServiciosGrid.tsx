'use client';

import type { Servicio } from '@/core/domain/entities/Servicio';
import { Badge } from '@/components/ui/Badge';

interface ServiciosGridProps {
  servicios: Servicio[];
  selectedCodigo: string | null;
  onSelectServicio: (servicio: Servicio) => void;
}

const SERVICE_ICONS: Record<string, string> = {
  SRV_NINERA: '🏠',
  SRV_CLASE_PRES: '🧑‍🏫',
  SRV_CLASE_ONLINE: '💻',
  SRV_TUTORIA_ASINC: '📬',
};

const PEDAGOGICAL_CODES = new Set([
  'SRV_CLASE_PRES',
  'SRV_CLASE_ONLINE',
  'SRV_TUTORIA_ASINC',
]);

export function ServiciosGrid({
  servicios,
  selectedCodigo,
  onSelectServicio,
}: ServiciosGridProps) {
  return (
    <section style={{ display: 'grid', gap: '0.85rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
        <h2 style={{ fontSize: '1.15rem' }}>Modalidades Operativas EduCare Kids</h2>
        <span style={{ fontSize: '0.84rem', color: 'var(--muted)' }}>
          Selecciona una modalidad para comprobar compatibilidad con asignaturas
        </span>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: '0.85rem',
        }}
      >
        {servicios.map((srv) => {
          const isSelected = selectedCodigo === srv.codigo_servicio;
          const isPedagogico = PEDAGOGICAL_CODES.has(srv.codigo_servicio);
          const icon = SERVICE_ICONS[srv.codigo_servicio] ?? '📘';

          return (
            <button
              key={srv.id_servicio ?? srv.codigo_servicio}
              type="button"
              onClick={() => onSelectServicio(srv)}
              className="card"
              style={{
                textAlign: 'left',
                cursor: 'pointer',
                display: 'grid',
                gap: '0.55rem',
                borderColor: isSelected ? 'var(--accent)' : 'var(--border)',
                background: isSelected ? 'var(--accent-soft)' : 'var(--surface)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '1.5rem' }} aria-hidden="true">
                  {icon}
                </span>
                <strong style={{ fontSize: '1.1rem', color: 'var(--accent)' }}>
                  {srv.precio_base_hora.toFixed(2)} €/h
                </strong>
              </div>

              <h3 style={{ fontSize: '1rem', color: 'var(--text)' }}>{srv.nombre_servicio}</h3>

              {srv.descripcion && (
                <p style={{ fontSize: '0.82rem', color: 'var(--muted)' }}>{srv.descripcion}</p>
              )}

              <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap', marginTop: '0.2rem' }}>
                <Badge
                  variant={srv.requiere_desplazamiento === 1 ? 'warning' : 'success'}
                  label={srv.requiere_desplazamiento === 1 ? 'Presencial <= 25 km' : 'Remoto / Online'}
                />
                <Badge
                  variant={isPedagogico ? 'info' : 'warning'}
                  label={isPedagogico ? 'Admite materias' : 'Solo cuidado asistencial'}
                />
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
