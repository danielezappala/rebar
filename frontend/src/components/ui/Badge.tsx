import React from 'react';
import { cn } from '@/lib/utils';

/* ── Lozenge variants ────────────────────────────────────────────────────── */
type BadgeVariant =
  | 'default' | 'info'
  | 'success'
  | 'warning'
  | 'destructive'
  | 'discovery'
  | 'outline'
  | 'gray' | 'blue' | 'green' | 'yellow' | 'red' | 'purple' | 'teal' | 'orange';

type BadgeSize = 'default' | 'soft';

interface BadgeProps {
  children: React.ReactNode;
  variant?: BadgeVariant;
  size?: BadgeSize;
  dot?: boolean;
  className?: string;
}

const variantClass: Record<BadgeVariant, string> = {
  default:     'lz-blue',
  info:        'lz-blue',
  success:     'lz-green',
  warning:     'lz-yellow',
  destructive: 'lz-red',
  discovery:   'lz-purple',
  outline:     '',
  gray:        'lz-gray',
  blue:        'lz-blue',
  green:       'lz-green',
  yellow:      'lz-yellow',
  red:         'lz-red',
  purple:      'lz-purple',
  teal:        'lz-teal',
  orange:      'lz-orange',
};

const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'default',
  size = 'default',
  dot = false,
  className = '',
}) => {
  const isOutline = variant === 'outline';

  return (
    <span
      className={cn(
        'lz',
        size === 'soft' && 'lz-soft',
        isOutline
          ? 'border border-[var(--border)] text-[var(--text-subtlest)] bg-transparent rounded-[var(--r-xs)]'
          : variantClass[variant],
        className,
      )}
    >
      {dot && <span className="dot" />}
      {children}
    </span>
  );
};

export default Badge;
