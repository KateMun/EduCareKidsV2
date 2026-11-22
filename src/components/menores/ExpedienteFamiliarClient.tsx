'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Familia } from '@/core/domain/entities/Familia';
import { ExpedienteMenorCard, type MenorExpedienteItem } from './ExpedienteMenorCard';
import { MenorFormModal } from './MenorFormModal';

interface ExpedienteFamiliarClientProps {
  familias: Familia[];
  initialFamiliaId?: number;
}

export function ExpedienteFamiliarClient({
  familias,
  initialFamiliaId,
}: ExpedienteFamiliarClientProps) {
  const [selectedFamiliaId, setSelectedFamiliaId] = useState<string>(
    initialFamiliaId ? String(initialFamiliaId) : ''
  );
  const [query, setQuery] = useState('');
  const [showInactive, setShowInactive] = useState(false);
  const [menores, setMenores] = useState<MenorExpedienteItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingMenor, setEditingMenor] = useState<MenorExpedienteItem | null>(null);

  const familiaNameById = useMemo(() => {
    const map = new Map<number, string>();
    for (const fam of familias) {
      if (fam.id_familia) {
        map.set(fam.id_familia, `${fam.apellidos_titular}, ${fam.nombre_titular}`);
      }
    }
    return map;
  }, [familias]);

  const loadMenores = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (selectedFamiliaId) params.set('id_familia', selectedFamiliaId);
      if (query.trim()) params.set('q', query.trim());
      if (showInactive) params.set('activo', 'all');

      const res = await fetch(`/api/menores?${params.toString()}`);
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error || 'No se pudieron cargar los expedientes de menores');
        return;
      }
      setMenores(json.data);
    } catch {
      setError('No se pudo conectar con /api/menores');
    } finally {
      setLoading(false);
    }
  }, [selectedFamiliaId, query, showInactive]);

  useEffect(() => {
    loadMenores();
  }, [loadMenores]);

  const handleDeactivateMenor = async (idMenor: number) => {
    setError(null);
    try {
      const res = await fetch(`/api/menores/${idMenor}`, { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error || 'No se pudo dar de baja al menor');
        return;
      }
      await loadMenores();
    } catch {
      setError('Error de red al dar de baja al menor');
    }
  };

  return (
    <div style={{ display: 'grid', gap: '1.25rem' }}>
      <div
        className="card"
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.75rem',
        }}
      >
        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', flex: 1 }}>
          <select
            aria-label="Filtrar por familia titular"
            className="field-input"
            style={{ maxWidth: '280px' }}
            value={selectedFamiliaId}
            onChange={(e) => setSelectedFamiliaId(e.target.value)}
          >
            <option value="">Todas las familias titulares</option>
            {familias.map((fam) => (
              <option key={fam.id_familia} value={fam.id_familia}>
                {fam.apellidos_titular}, {fam.nombre_titular} ({fam.dni_nie})
              </option>
            ))}
          </select>

          <input
            aria-label="Buscar menor por nombre o apellidos"
            className="field-input"
            style={{ maxWidth: '240px' }}
            placeholder="Buscar menor..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />

          <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.875rem' }}>
            <input
              type="checkbox"
              checked={showInactive}
              onChange={(e) => setShowInactive(e.target.checked)}
            />
            Mostrar bajas históricas
          </label>
        </div>

        <button
          type="button"
          className="btn btn-primary"
          disabled={familias.length === 0}
          onClick={() => {
            setEditingMenor(null);
            setModalOpen(true);
          }}
        >
          + Alta de menor
        </button>
      </div>

      {familias.length === 0 && (
        <div className="card">
          <p style={{ color: 'var(--muted)', fontSize: '0.92rem' }}>
            No hay familias titulares activas todavía. Da de alta primero una familia en el catálogo de
            Familias para registrar menores.
          </p>
        </div>
      )}

      {error && (
        <div className="card" role="alert" style={{ borderColor: 'var(--danger)' }}>
          <p className="field-error">{error}</p>
        </div>
      )}

      {loading ? (
        <div className="card">
          <p style={{ color: 'var(--muted)' }}>Calculando edades y cargando expedientes...</p>
        </div>
      ) : menores.length === 0 ? (
        <div className="card">
          <p style={{ color: 'var(--muted)' }}>
            No hay menores registrados para los filtros seleccionados.
          </p>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: '0.9rem' }}>
          {menores.map((menor) => (
            <ExpedienteMenorCard
              key={menor.id_menor}
              menor={menor}
              familiaLabel={familiaNameById.get(menor.id_familia)}
              onEditMenor={(item) => {
                setEditingMenor(item);
                setModalOpen(true);
              }}
              onDeactivateMenor={handleDeactivateMenor}
              onRefresh={loadMenores}
            />
          ))}
        </div>
      )}

      {modalOpen && (
        <MenorFormModal
          key={editingMenor?.id_menor ?? `new-menor-${selectedFamiliaId || 'global'}`}
          isOpen={modalOpen}
          familias={familias}
          defaultFamiliaId={selectedFamiliaId ? Number(selectedFamiliaId) : undefined}
          initialData={editingMenor}
          onSaved={loadMenores}
          onClose={() => {
            setModalOpen(false);
            setEditingMenor(null);
          }}
        />
      )}
    </div>
  );
}
