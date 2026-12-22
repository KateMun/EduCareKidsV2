import Link from 'next/link';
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
          flexWrap: 'wrap',
          gap: '1rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem', flexWrap: 'wrap' }}>
          <Link href="/" style={{ textDecoration: 'none', color: 'var(--text)', fontWeight: 700, fontSize: '1.125rem' }}>
            EduCare Kids V2
          </Link>
          <nav style={{ display: 'flex', gap: '1rem', fontSize: '0.92rem' }}>
            <Link href="/" style={{ color: 'var(--muted)', textDecoration: 'none' }}>Sede</Link>
            <Link href="/familias" style={{ color: 'var(--accent)', fontWeight: 600, textDecoration: 'none' }}>Familias</Link>
            <Link href="/menores" style={{ color: 'var(--accent)', fontWeight: 600, textDecoration: 'none' }}>Menores y Alérgenos</Link>
            <Link href="/tarifas" style={{ color: 'var(--accent)', fontWeight: 600, textDecoration: 'none' }}>Servicios y Tarifas</Link>
            <Link href="/catalogo" style={{ color: 'var(--accent)', fontWeight: 600, textDecoration: 'none' }}>Catálogo y Materias</Link>
            <Link href="/calendario" style={{ color: 'var(--accent)', fontWeight: 600, textDecoration: 'none' }}>Calendario</Link>
            <Link href="/bonos" style={{ color: 'var(--accent)', fontWeight: 600, textDecoration: 'none' }}>Bonos Prepago</Link>
          </nav>
        </div>
        <Badge label="Sprint 1 · 3FN SQLite" />
      </div>
    </header>
  );
}
