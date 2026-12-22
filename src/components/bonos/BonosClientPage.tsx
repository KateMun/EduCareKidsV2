'use client';

import { useCallback, useState } from 'react';
import type { BonoFamilia } from '@/core/domain/entities/BonoFamilia';
import type { CatalogoBono } from '@/core/domain/entities/CatalogoBono';
import type { Familia } from '@/core/domain/entities/Familia';
import type { AuditoriaEventoRecord } from '@/core/services/P03LowBalanceAlertEngine';
import { BonoPurchaseModal } from './BonoPurchaseModal';
import { WalletWidget } from './WalletWidget';

interface BonosClientPageProps {
  familias: Familia[];
  catalogo: CatalogoBono[];
  initialIdFamilia: number | null;
  initialBonos: BonoFamilia[];
  initialSaldo: number;
  initialAlertas: AuditoriaEventoRecord[];
}

export function BonosClientPage({
  familias,
  catalogo,
  initialIdFamilia,
  initialBonos,
  initialSaldo,
  initialAlertas,
}: BonosClientPageProps) {
  const [selectedFamilia, setSelectedFamilia] = useState<number | null>(initialIdFamilia);
  const [bonos, setBonos] = useState<BonoFamilia[]>(initialBonos);
  const [saldo, setSaldo] = useState<number>(initialSaldo);
  const [alertas, setAlertas] = useState<AuditoriaEventoRecord[]>(initialAlertas);
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [horasConsumo, setHorasConsumo] = useState('2');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadFamiliaData = useCallback(async (idFam: number) => {
    setError(null);
    const res = await fetch(`/api/bonos?id_familia=${idFam}`);
    const json = await res.json();
    if (!res.ok || !json.success) {
      setError(json.error ?? 'Error al cargar los bonos de la familia');
      return;
    }
    setBonos(json.data ?? []);
    setSaldo(json.saldoDisponible ?? 0);
    setAlertas(json.alertas ?? []);
  }, []);

  const handleFamiliaChange = async (nextId: number) => {
    setSelectedFamilia(nextId);
    setFeedback(null);
    await loadFamiliaData(nextId);
  };

  const handleComprarBono = async (idCatalogoBono: number) => {
    if (!selectedFamilia) return;
    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch('/api/bonos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id_familia: selectedFamilia, id_catalogo_bono: idCatalogoBono }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error ?? 'No se pudo completar la compra del bono');
        return;
      }
      setModalOpen(false);
      setFeedback(`Bono adquirido correctamente. Nuevo saldo: ${(json.saldoDisponible ?? 0).toFixed(2)} h.`);
      await loadFamiliaData(selectedFamilia);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSimularConsumo = async () => {
    if (!selectedFamilia) return;
    const horas = Number(horasConsumo);
    if (!Number.isFinite(horas) || horas <= 0) {
      setError('Introduzca una cantidad de horas válida (> 0).');
      return;
    }
    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch('/api/bonos/consumir', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id_familia: selectedFamilia, duracion_horas: horas }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error ?? 'Saldo insuficiente o error al descontar horas (P02)');
        return;
      }
      const msgBase = `P02 descontó ${json.debit.horasDescontadas} h (saldo restante: ${json.debit.saldoNuevo.toFixed(2)} h).`;
      const msgAlerta = json.alertaP03?.alertaEmitida
        ? ' Motor P03 emitió alerta preventiva y registró evento de auditoría.'
        : '';
      setFeedback(msgBase + msgAlerta);
      await loadFamiliaData(selectedFamilia);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div
        style={{
          background: '#ffffff',
          border: '1px solid var(--border)',
          borderRadius: '12px',
          padding: '1.25rem',
        }}
      >
        <h1 style={{ margin: '0 0 0.35rem 0', fontSize: '1.45rem' }}>
          Monedero de Bonos Prepago (M05 · CRUD 11, 12, P02 y P03)
        </h1>
        <p style={{ margin: 0, color: 'var(--muted)', fontSize: '0.92rem' }}>
          Gestione paquetes de 5h (-5%), 10h (-10%) y 20h (-15%), pruebe el débito automático ACID
          (P02) y compruebe el disparo auditado de alerta cuando el saldo sea ≤ 2.0 h (P03).
        </p>

        {familias.length > 0 && (
          <div style={{ marginTop: '1rem', display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            <label htmlFor="selector-familia-bono" style={{ fontWeight: 600, fontSize: '0.9rem' }}>
              Familia titular:
            </label>
            <select
              id="selector-familia-bono"
              value={selectedFamilia ?? ''}
              onChange={(e) => handleFamiliaChange(Number(e.target.value))}
              style={{
                padding: '0.45rem 0.75rem',
                borderRadius: '8px',
                border: '1px solid var(--border)',
                fontSize: '0.9rem',
              }}
            >
              {familias.map((f) => (
                <option key={f.id_familia} value={f.id_familia}>
                  {f.apellidos_titular}, {f.nombre_titular} ({f.distancia_sede_km} km)
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {error && (
        <div
          role="alert"
          style={{
            background: '#fef2f2',
            border: '1px solid #fca5a5',
            color: '#991b1b',
            padding: '0.75rem 1rem',
            borderRadius: '10px',
            fontWeight: 600,
          }}
        >
          {error}
        </div>
      )}

      {feedback && (
        <div
          style={{
            background: '#f0fdf4',
            border: '1px solid #86efac',
            color: '#166534',
            padding: '0.75rem 1rem',
            borderRadius: '10px',
            fontWeight: 600,
          }}
        >
          {feedback}
        </div>
      )}

      <WalletWidget
        saldoHoras={saldo}
        horasReferencia={Math.max(10, ...bonos.map((b) => b.horas_iniciales), 0)}
        onRecargarClick={() => setModalOpen(true)}
      />

      <div
        style={{
          background: '#ffffff',
          border: '1px solid var(--border)',
          borderRadius: '12px',
          padding: '1.25rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '1rem',
        }}
      >
        <div>
          <h2 style={{ margin: '0 0 0.25rem 0', fontSize: '1.05rem' }}>
            Pagar reserva con saldo de bono (Simulación P02 + P03)
          </h2>
          <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--muted)' }}>
            Descuenta horas transaccionalmente en SQLite y evalúa automáticamente el umbral ≤ 2 h.
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          <input
            type="number"
            min="0.5"
            step="0.5"
            value={horasConsumo}
            onChange={(e) => setHorasConsumo(e.target.value)}
            aria-label="Horas a descontar"
            style={{
              width: '84px',
              padding: '0.45rem 0.6rem',
              borderRadius: '8px',
              border: '1px solid var(--border)',
            }}
          />
          <button
            type="button"
            disabled={submitting || !selectedFamilia}
            onClick={handleSimularConsumo}
            style={{
              background: '#0f172a',
              color: '#ffffff',
              border: 'none',
              borderRadius: '8px',
              padding: '0.5rem 0.95rem',
              fontWeight: 600,
              cursor: submitting ? 'not-allowed' : 'pointer',
            }}
          >
            Descontar con P02
          </button>
        </div>
      </div>

      <div
        style={{
          background: '#ffffff',
          border: '1px solid var(--border)',
          borderRadius: '12px',
          padding: '1.25rem',
        }}
      >
        <h2 style={{ margin: '0 0 0.75rem 0', fontSize: '1.05rem' }}>
          Bonos adquiridos por la familia (CRUD 12)
        </h2>
        {bonos.length === 0 ? (
          <p style={{ margin: 0, color: 'var(--muted)', fontSize: '0.9rem' }}>
            Esta familia aún no tiene bonos registrados.
          </p>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.88rem' }}>
            <thead>
              <tr style={{ textAlign: 'left', borderBottom: '1px solid var(--border)' }}>
                <th style={{ padding: '0.5rem' }}>ID</th>
                <th style={{ padding: '0.5rem' }}>Horas iniciales</th>
                <th style={{ padding: '0.5rem' }}>Horas restantes</th>
                <th style={{ padding: '0.5rem' }}>Caducidad</th>
                <th style={{ padding: '0.5rem' }}>Estado</th>
                <th style={{ padding: '0.5rem' }}>Alerta P03</th>
              </tr>
            </thead>
            <tbody>
              {bonos.map((b) => (
                <tr key={b.id_bono_familia} style={{ borderBottom: '1px solid #f1f5f9' }}>
                  <td style={{ padding: '0.5rem' }}>#{b.id_bono_familia}</td>
                  <td style={{ padding: '0.5rem' }}>{b.horas_iniciales} h</td>
                  <td style={{ padding: '0.5rem', fontWeight: 700 }}>{b.horas_restantes.toFixed(2)} h</td>
                  <td style={{ padding: '0.5rem' }}>{b.fecha_caducidad}</td>
                  <td style={{ padding: '0.5rem' }}>{b.estado_bono}</td>
                  <td style={{ padding: '0.5rem' }}>
                    {b.alerta_saldo_bajo_emitida === 1 ? 'Emitida' : 'No'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div
        style={{
          background: '#ffffff',
          border: '1px solid var(--border)',
          borderRadius: '12px',
          padding: '1.25rem',
        }}
      >
        <h2 style={{ margin: '0 0 0.75rem 0', fontSize: '1.05rem' }}>
          Auditoría de Alertas de Saldo Bajo (MNF02 / P03)
        </h2>
        {alertas.length === 0 ? (
          <p style={{ margin: 0, color: 'var(--muted)', fontSize: '0.9rem' }}>
            Sin alertas registradas para esta familia.
          </p>
        ) : (
          <ul style={{ margin: 0, paddingLeft: '1.25rem', fontSize: '0.86rem', display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
            {alertas.map((a) => (
              <li key={a.id_log}>
                <strong>{a.tipo_evento}</strong> · {a.fecha_evento} — <code>{a.detalles}</code>
              </li>
            ))}
          </ul>
        )}
      </div>

      <BonoPurchaseModal
        open={modalOpen}
        catalogo={catalogo}
        submitting={submitting}
        onClose={() => setModalOpen(false)}
        onSelectBono={handleComprarBono}
      />
    </div>
  );
}
