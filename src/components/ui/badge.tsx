import type { HTMLAttributes } from 'react';
import { cn } from '../../lib/cn';

type BadgeVariant = 'default' | 'demo' | 'success' | 'info' | 'warning' | 'outline';

const variantClasses: Record<BadgeVariant, string> = {
  default: 'border-[var(--border)] bg-[var(--surface-hover)] text-[var(--text-muted)]',
  demo: 'border-transparent bg-[var(--warning-soft)] text-[var(--warning-text)]',
  success: 'border-transparent bg-[var(--success-soft)] text-[var(--success-text)]',
  info: 'border-transparent bg-[var(--primary-soft)] text-[var(--primary-text)]',
  warning: 'border-transparent bg-[var(--warning-soft)] text-[var(--warning-text)]',
  outline: 'border-[var(--border-strong)] bg-transparent text-[var(--text-muted)]',
};

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

export function Badge({ variant = 'default', className, ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap',
        variantClasses[variant],
        className,
      )}
      {...props}
    />
  );
}
