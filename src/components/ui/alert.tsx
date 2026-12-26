import type { HTMLAttributes, ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, Info, ShieldAlert } from 'lucide-react';
import { cn } from '../../lib/cn';

type AlertVariant = 'info' | 'warning' | 'demo' | 'success' | 'error';

const variantClasses: Record<AlertVariant, string> = {
  info: 'border-[color-mix(in_srgb,var(--primary)_30%,transparent)] bg-[var(--primary-soft)] text-[var(--text)]',
  warning:
    'border-[color-mix(in_srgb,var(--warning)_35%,transparent)] bg-[var(--warning-soft)] text-[var(--text)]',
  demo: 'border-[color-mix(in_srgb,var(--warning)_35%,transparent)] bg-[var(--warning-soft)] text-[var(--text)]',
  success:
    'border-[color-mix(in_srgb,var(--success)_30%,transparent)] bg-[var(--success-soft)] text-[var(--text)]',
  error:
    'border-[color-mix(in_srgb,var(--danger)_35%,transparent)] bg-[var(--danger-soft)] text-[var(--text)]',
};

const iconClasses: Record<AlertVariant, string> = {
  info: 'text-[var(--primary-text)]',
  warning: 'text-[var(--warning-text)]',
  demo: 'text-[var(--warning-text)]',
  success: 'text-[var(--success-text)]',
  error: 'text-[var(--danger-text)]',
};

const iconByVariant: Record<AlertVariant, ReactNode> = {
  info: <Info aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />,
  warning: <AlertTriangle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />,
  demo: <AlertTriangle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />,
  success: <CheckCircle2 aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />,
  error: <ShieldAlert aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />,
};

export interface AlertProps extends Omit<HTMLAttributes<HTMLDivElement>, 'role'> {
  variant?: AlertVariant;
  title?: string;
  role?: 'status' | 'alert' | 'note' | 'alertdialog';
}

export function Alert({
  variant = 'info',
  title,
  className,
  children,
  role = 'note',
  ...props
}: AlertProps) {
  return (
    <div
      role={role}
      className={cn(
        'flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm',
        variantClasses[variant],
        className,
      )}
      {...props}
    >
      <span className={cn('shrink-0', iconClasses[variant])}>{iconByVariant[variant]}</span>
      <div className="min-w-0 space-y-0.5">
        {title ? <p className="font-semibold text-[var(--text)]">{title}</p> : null}
        {children ? <div className="text-sm leading-relaxed">{children}</div> : null}
      </div>
    </div>
  );
}
