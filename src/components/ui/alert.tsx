import type { HTMLAttributes, ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, Info, ShieldAlert } from 'lucide-react';
import { cn } from '../../lib/cn';

type AlertVariant = 'info' | 'warning' | 'demo' | 'success' | 'error';

const variantClasses: Record<AlertVariant, string> = {
  info: 'border-blue-200 bg-blue-50 text-blue-950',
  warning: 'border-amber-300 bg-amber-50 text-amber-950',
  demo: 'border-amber-300 bg-amber-50 text-amber-950',
  success: 'border-emerald-200 bg-emerald-50 text-emerald-950',
  error: 'border-rose-200 bg-rose-50 text-rose-950',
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
        'flex items-start gap-2.5 rounded-lg border px-4 py-3 text-sm',
        variantClasses[variant],
        className,
      )}
      {...props}
    >
      {iconByVariant[variant]}
      <div className="min-w-0 space-y-0.5">
        {title ? <p className="font-semibold">{title}</p> : null}
        {children ? <div className="text-sm leading-relaxed">{children}</div> : null}
      </div>
    </div>
  );
}
