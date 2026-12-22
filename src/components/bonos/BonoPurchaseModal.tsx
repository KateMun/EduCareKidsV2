'use client';

import type { CatalogoBono } from '@/core/domain/entities/CatalogoBono';

interface BonoPurchaseModalProps {
  open: boolean;
  catalogo: CatalogoBono[];
  submitting: boolean;
  onClose: () => void;
  onSelectBono: (idCatalogoBono: number) => void;
}

export function BonoPurchaseModal({
  open,
  catalogo,
  submitting,
  onClose,
  onSelectBono,
}: BonoPurchaseModalProps) {
  if (!open) return null;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(15, 23, 42, 0.55)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1rem',
        zIndex: 50,
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Comprar bono de horas prepago"
        style={{
          background: '#ffffff',
          borderRadius: '14px',
          maxWidth: '640px',
          width: '100%',
          padding: '1.5rem',
          boxShadow: '0 24px 60px rgba(0, 0, 0, 0.25)',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '1rem',
          }}
        >
          <h2 style={{ margin: 0, fontSize: '1.25rem' }}>Adquirir Bono Prepago</h2>
          <button
            type="button"
            onClick={onClose}
            style={{
              background: 'transparent',
              border: '1px solid var(--border)',
              borderRadius: '8px',
              padding: '0.35rem 0.7rem',
              cursor: 'pointer',
            }}
          >
            Cerrar
          </button>
        </div>

        <p style={{ marginTop: 0, fontSize: '0.9rem', color: 'var(--muted)' }}>
          Seleccione un paquete comercial (CRUD 11) para abonarlo de forma inmediata en el monedero
          familiar de prueba (CRUD 12):
        </p>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '0.85rem' }}>
          {catalogo.map((bono) => (
            <div
              key={bono.id_catalogo_bono}
              style={{
                border: '1px solid var(--border)',
                borderRadius: '12px',
                padding: '1rem',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: '0.75rem',
              }}
            >
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.98rem' }}>{bono.nombre_bono}</div>
                <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#0369a1', margin: '0.25rem 0' }}>
                  {bono.precio_total.toFixed(2)} €
                </div>
                <div style={{ fontSize: '0.82rem', color: 'var(--muted)' }}>
                  {bono.horas_totales} h · -{bono.porcentaje_descuento}% · {bono.dias_validez} días
                </div>
              </div>
              <button
                type="button"
                disabled={submitting || !bono.id_catalogo_bono}
                onClick={() => bono.id_catalogo_bono && onSelectBono(bono.id_catalogo_bono)}
                style={{
                  background: '#0f766e',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '8px',
                  padding: '0.55rem 0.85rem',
                  fontWeight: 600,
                  cursor: submitting ? 'not-allowed' : 'pointer',
                }}
              >
                {submitting ? 'Procesando...' : 'Recargar paquete'}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
