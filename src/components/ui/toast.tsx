import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { cn } from '../../lib/cn';
import {
  ToastContext,
  type ToastContextValue,
  type ToastItem,
  type ToastVariant,
} from './toast-context';

const variantStyles: Record<ToastVariant, string> = {
  success: 'border-[color-mix(in_srgb,var(--success)_35%,transparent)] bg-[var(--surface-raised)]',
  info: 'border-[color-mix(in_srgb,var(--primary)_35%,transparent)] bg-[var(--surface-raised)]',
  warning: 'border-[color-mix(in_srgb,var(--warning)_40%,transparent)] bg-[var(--surface-raised)]',
  error: 'border-[color-mix(in_srgb,var(--danger)_40%,transparent)] bg-[var(--surface-raised)]',
};

const variantIcon: Record<ToastVariant, ReactNode> = {
  success: <CheckCircle2 className="h-4 w-4 text-[var(--success-text)]" aria-hidden="true" />,
  info: <Info className="h-4 w-4 text-[var(--primary-text)]" aria-hidden="true" />,
  warning: <AlertTriangle className="h-4 w-4 text-[var(--warning-text)]" aria-hidden="true" />,
  error: <AlertTriangle className="h-4 w-4 text-[var(--danger-text)]" aria-hidden="true" />,
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const counter = useRef(0);

  const dismiss = useCallback((id: string) => {
    setToasts((current) => current.filter((item) => item.id !== id));
  }, []);

  const toast = useCallback(
    (input: {
      variant?: ToastVariant;
      title: string;
      description?: string;
      durationMs?: number;
    }) => {
      counter.current += 1;
      const id = `toast-${counter.current}`;
      const item: ToastItem = {
        id,
        variant: input.variant ?? 'info',
        title: input.title,
        description: input.description,
      };
      setToasts((current) => [...current.slice(-2), item]);
      const duration = input.durationMs ?? (item.variant === 'error' ? 8000 : 5000);
      window.setTimeout(() => dismiss(id), duration);
    },
    [dismiss],
  );

  const value = useMemo<ToastContextValue>(() => ({ toast, dismiss }), [toast, dismiss]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <section
        aria-label="Notifications"
        className="pointer-events-none fixed inset-x-4 bottom-4 z-[90] flex flex-col items-end gap-2 sm:inset-x-auto sm:right-6 sm:bottom-6"
      >
        {toasts.map((item) => (
          <div
            key={item.id}
            role={item.variant === 'error' ? 'alert' : 'status'}
            className={cn(
              'pointer-events-auto flex w-full max-w-sm items-start gap-2.5 rounded-xl border p-3.5 text-[var(--text)] shadow-[var(--shadow-lg)]',
              variantStyles[item.variant],
            )}
          >
            <span className="mt-0.5 shrink-0">{variantIcon[item.variant]}</span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">{item.title}</p>
              {item.description ? (
                <p className="mt-0.5 text-xs leading-relaxed text-[var(--text-muted)]">
                  {item.description}
                </p>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => dismiss(item.id)}
              aria-label="Dismiss notification"
              className="shrink-0 rounded-md p-1 text-[var(--text-subtle)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        ))}
      </section>
    </ToastContext.Provider>
  );
}
