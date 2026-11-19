type BadgeVariant = 'info' | 'success' | 'warning';

interface BadgeProps {
  label: string;
  variant?: BadgeVariant;
}

const VARIANT_STYLES: Record<BadgeVariant, { background: string; color: string }> = {
  info: { background: 'var(--accent-soft)', color: 'var(--accent)' },
  success: { background: '#dcfce7', color: '#166534' },
  warning: { background: '#ffedd5', color: '#9a3412' },
};

export function Badge({ label, variant = 'info' }: BadgeProps) {
  const palette = VARIANT_STYLES[variant];
  return (
    <span
      style={{
        background: palette.background,
        color: palette.color,
        fontSize: '0.75rem',
        fontWeight: 600,
        padding: '0.25rem 0.625rem',
        borderRadius: '999px',
        display: 'inline-block',
        whiteSpace: 'nowrap',
      }}
    >
      {label}
    </span>
  );
}
