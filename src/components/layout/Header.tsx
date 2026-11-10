import { Badge } from '@/components/ui/Badge';

export function Header() {
  return (
    <header
      style={{
        background: '#ffffff',
        borderBottom: '1px solid var(--border)',
        padding: '1rem 1.25rem',
      }}
    >
      <div
        style={{
          maxWidth: '960px',
          margin: '0 auto',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '1rem',
        }}
      >
        <strong style={{ fontSize: '1.125rem' }}>EduCare Kids V2</strong>
        <Badge label="Sprint 1 · 3FN SQLite" />
      </div>
    </header>
  );
}
