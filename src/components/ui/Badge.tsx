interface BadgeProps {
  label: string;
}

export function Badge({ label }: BadgeProps) {
  return (
    <span
      style={{
        background: 'var(--accent-soft)',
        color: 'var(--accent)',
        fontSize: '0.75rem',
        fontWeight: 600,
        padding: '0.25rem 0.625rem',
        borderRadius: '999px',
      }}
    >
      {label}
    </span>
  );
}
