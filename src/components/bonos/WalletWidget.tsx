'use client';

import { LOW_BALANCE_THRESHOLD_HOURS } from '@/core/services/P03LowBalanceAlertEngine';

interface WalletWidgetProps {
  saldoHoras: number;
  horasReferencia?: number;
  onRecargarClick?: () => void;
}

export function WalletWidget({
  saldoHoras,
  horasReferencia = 10,
  onRecargarClick,
}: WalletWidgetProps) {
  const isCritical = saldoHoras <= LOW_BALANCE_THRESHOLD_HOURS;
  const isMedium = !isCritical && saldoHoras <= 5;
  const pct = Math.min(100, Math.max(0, (saldoHoras / Math.max(1, horasReferencia)) * 100));

  const barColor = isCritical ? '#dc2626' : isMedium ? '#d97706' : '#16a34a';
  const bgColor = isCritical ? '#fef2f2' : isMedium ? '#fffbeb' : '#f0fdf4';
  const borderColor = isCritical ? '#fca5a5' : isMedium ? '#fcd34d' : '#86efac';
  const badgeText = isCritical
    ? 'Saldo crítico ≤ 2 h (P03)'
    : isMedium
      ? 'Saldo medio (2–5 h)'
      : 'Saldo saludable (> 5 h)';

  return (
    <div
      style={{
        background: bgColor,
        border: `1px solid ${borderColor}`,
        borderRadius: '12px',
        padding: '1rem 1.25rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.75rem',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.75rem',
        }}
      >
        <div>
          <div style={{ fontSize: '0.82rem', color: 'var(--muted)', fontWeight: 600 }}>
            MONEDERO DE BONOS PREPAGO (M05)
          </div>
          <div style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--text)' }}>
            {saldoHoras.toFixed(2)} h{' '}
            <span style={{ fontSize: '0.9rem', fontWeight: 500, color: 'var(--muted)' }}>
              disponibles
            </span>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
          <span
            style={{
              background: barColor,
              color: '#ffffff',
              fontSize: '0.78rem',
              fontWeight: 700,
              padding: '0.3rem 0.7rem',
              borderRadius: '999px',
            }}
          >
            {badgeText}
          </span>
          {onRecargarClick && (
            <button
              type="button"
              onClick={onRecargarClick}
              style={{
                background: '#0284c7',
                color: '#ffffff',
                border: 'none',
                borderRadius: '8px',
                padding: '0.5rem 0.9rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              + Recargar bono
            </button>
          )}
        </div>
      </div>

      <div
        style={{
          height: '10px',
          width: '100%',
          background: '#e2e8f0',
          borderRadius: '999px',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            height: '100%',
            width: `${pct}%`,
            background: barColor,
            transition: 'width 0.25s ease',
          }}
        />
      </div>

      {isCritical && (
        <div
          role="alert"
          style={{
            fontSize: '0.88rem',
            color: '#991b1b',
            fontWeight: 600,
          }}
        >
          Aviso preventivo P03: su saldo es igual o inferior a 2 horas. Se recomienda adquirir un
          nuevo paquete (5h, 10h o 20h) para evitar interrupciones en sus reservas.
        </div>
      )}
    </div>
  );
}
