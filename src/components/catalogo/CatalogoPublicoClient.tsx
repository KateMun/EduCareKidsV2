'use client';

import { useCallback, useState } from 'react';
import type { Materia } from '@/core/domain/entities/Materia';
import type { Servicio } from '@/core/domain/entities/Servicio';
import { MateriasFilterTabs } from './MateriasFilterTabs';
import { ServiciosGrid } from './ServiciosGrid';

interface CatalogoPublicoClientProps {
  initialServicios: Servicio[];
  initialMaterias: Materia[];
}

const PEDAGOGICAL_CODES = new Set([
  'SRV_CLASE_PRES',
  'SRV_CLASE_ONLINE',
  'SRV_TUTORIA_ASINC',
]);

export function CatalogoPublicoClient({
  initialServicios,
  initialMaterias,
}: CatalogoPublicoClientProps) {
  const [servicios] = useState<Servicio[]>(initialServicios);
  const [materias, setMaterias] = useState<Materia[]>(initialMaterias);
  const [selectedServicio, setSelectedServicio] = useState<Servicio | null>(
    initialServicios.find((s) => s.codigo_servicio === 'SRV_CLASE_PRES') ??
      initialServicios[0] ??
      null
  );
  const [error, setError] = useState<string | null>(null);

  const reloadMaterias = useCallback(async () => {
    setError(null);
    try {
      const res = await fetch('/api/materias');
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error || 'Error al actualizar el listado de asignaturas');
        return;
      }
      setMaterias(json.data);
    } catch {
      setError('No se pudo conectar con /api/materias');
    }
  }, []);

  const allowsSubjects = selectedServicio
    ? PEDAGOGICAL_CODES.has(selectedServicio.codigo_servicio)
    : true;

  return (
    <div style={{ display: 'grid', gap: '1.25rem' }}>
      {error && (
        <div className="card" role="alert" style={{ borderColor: 'var(--danger)' }}>
          <p className="field-error">{error}</p>
        </div>
      )}

      <ServiciosGrid
        servicios={servicios}
        selectedCodigo={selectedServicio?.codigo_servicio ?? null}
        onSelectServicio={setSelectedServicio}
      />

      <MateriasFilterTabs
        materias={materias}
        selectedServiceName={selectedServicio?.nombre_servicio ?? null}
        selectedServiceAllowsSubjects={allowsSubjects}
        onRefresh={reloadMaterias}
      />
    </div>
  );
}
