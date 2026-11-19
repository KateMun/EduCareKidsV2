'use client';

import { useCallback, useEffect, useState } from 'react';
import type { FamiliaConElegibilidad } from '@/core/services/DistanceEligibilityService';
import { FamiliaCard } from './FamiliaCard';
import { FamiliaForm } from './FamiliaForm';

interface FamiliaListProps {
  radioMaxKm?: number;
}

export function FamiliaList({ radioMaxKm = 25 }: FamiliaListProps) {
  const [familias, setFamilias] = useState<FamiliaConElegibilidad[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [showInactive, setShowInactive] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<FamiliaConElegibilidad | null>(null);

  const loadFamilias = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (query.trim()) params.set('q', query.trim());
      if (showInactive) params.set('activo', 'all');

      const res = await fetch(`/api/familias?${params.toString()}`);
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error || 'Error al cargar el catálogo familiar');
        return;
      }
      setFamilias(json.data);
    } catch {
      setError('No se pudo conectar con /api/familias');
    } finally {
      setLoading(false);
    }
  }, [query, showInactive]);

  useEffect(() => {
    loadFamilias();
  }, [loadFamilias]);

  const handleDeactivate = async (id: number) => {
    setError(null);
    try {
      const res = await fetch(`/api/familias/${id}`, { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error || 'No se pudo dar de baja la familia');
        return;
      }
      await loadFamilias();
    } catch {
      setError('Error de red al dar de baja la familia');
    }
  };

  return (
    <div style={{ display: 'grid', gap: '1.25rem' }}>
      <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', flex: 1 }}>
          <input
            aria-label="Buscar familia por apellidos o DNI"
            className="field-input"
            style={{ maxWidth: '280px' }}
            placeholder="Buscar por apellidos, DNI o email..."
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
          onClick={() => {
            setEditing(null);
            setShowForm((prev) => !prev);
          }}
        >
          {showForm && !editing ? 'Cerrar formulario' : '+ Alta de familia'}
        </button>
      </div>

      {(showForm || editing) && (
        <FamiliaForm
          key={editing?.id_familia ?? 'new'}
          initialData={editing}
          radioMaxKm={radioMaxKm}
          onSuccess={() => {
            setShowForm(false);
            setEditing(null);
            loadFamilias();
          }}
          onCancel={() => {
            setShowForm(false);
            setEditing(null);
          }}
        />
      )}

      {error && (
        <div role="alert" className="card" style={{ borderColor: '#fecaca', background: '#fef2f2', color: 'var(--danger)' }}>
          {error}
        </div>
      )}

      {loading ? (
        <div style={{ display: 'grid', gap: '0.75rem' }} aria-busy="true" aria-label="Cargando familias">
          <div className="skeleton" />
          <div className="skeleton" />
        </div>
      ) : familias.length === 0 ? (
        <div className="card" style={{ color: 'var(--muted)' }}>
          No hay familias registradas con los filtros actuales.
        </div>
      ) : (
        <div style={{ display: 'grid', gap: '0.9rem' }}>
          {familias.map((familia) => (
            <FamiliaCard
              key={familia.id_familia}
              familia={familia}
              onEdit={(item) => {
                setEditing(item);
                setShowForm(true);
              }}
              onDeactivate={handleDeactivate}
            />
          ))}
        </div>
      )}
    </div>
  );
}
