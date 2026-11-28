'use client';

import { useCallback, useState } from 'react';
import { PricingSimulatorWidget } from './PricingSimulatorWidget';
import { TarifasTable, type ServicioConTarifas } from './TarifasTable';

interface CatalogoTarifasClientProps {
  initialServicios: ServicioConTarifas[];
}

export function CatalogoTarifasClient({ initialServicios }: CatalogoTarifasClientProps) {
  const [servicios, setServicios] = useState<ServicioConTarifas[]>(initialServicios);
  const [error, setError] = useState<string | null>(null);

  const reloadServicios = useCallback(async () => {
    setError(null);
    try {
      const res = await fetch('/api/servicios');
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error || 'No se pudo recargar el catálogo de servicios');
        return;
      }
      setServicios(json.data);
    } catch {
      setError('Error de conexión con /api/servicios');
    }
  }, []);

  return (
    <div style={{ display: 'grid', gap: '1.25rem' }}>
      {error && (
        <div className="card" role="alert" style={{ borderColor: 'var(--danger)' }}>
          <p className="field-error">{error}</p>
        </div>
      )}

      <PricingSimulatorWidget servicios={servicios} />
      <TarifasTable servicios={servicios} onUpdated={reloadServicios} />
    </div>
  );
}
