import React from 'react';
import { cn } from '@/lib/utils';

type BadgeVariant = 'default' | 'success' | 'warning' | 'destructive' | 'outline' | 'discovery' | 'info';

interface BadgeProps {
  children: React.ReactNode;
  variant?: BadgeVariant;
  className?: string;
}

const variantClasses: Record<BadgeVariant, string> = {
  default:     'bg-[var(--ads-info-bg)]       text-[var(--ads-info-fg)]',
  info:        'bg-[var(--ads-info-bg)]       text-[var(--ads-info-fg)]',
  success:     'bg-[var(--ads-success-bg)]    text-[var(--ads-success-fg)]',
  warning:     'bg-[var(--ads-warning-bg)]    text-[var(--ads-warning-fg)]',
  destructive: 'bg-[var(--ads-danger-bg)]     text-[var(--ads-danger-fg)]',
  discovery:   'bg-[var(--ads-discovery-bg)]  text-[var(--ads-discovery-fg)]',
  outline:     'border border-[var(--border)]  text-[var(--muted-foreground)] bg-transparent',
};

const Badge: React.FC<BadgeProps> = ({ children, variant = 'default', className = '' }) => {
  return (
    <span
      className={cn(
        'inline-flex items-center px-2 py-0.5 rounded-sm text-xs font-medium',
        variantClasses[variant],
        className
      )}
    >
      {children}
    </span>
  );
};

export default Badge;
