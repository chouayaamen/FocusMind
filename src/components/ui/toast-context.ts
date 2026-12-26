import { createContext, useContext } from 'react';

export type ToastVariant = 'success' | 'info' | 'warning' | 'error';

export interface ToastItem {
  id: string;
  variant: ToastVariant;
  title: string;
  description?: string;
}

export interface ToastContextValue {
  toast(input: {
    variant?: ToastVariant;
    title: string;
    description?: string;
    durationMs?: number;
  }): void;
  dismiss(id: string): void;
}

export const ToastContext = createContext<ToastContextValue | null>(null);

export function useToast(): ToastContextValue {
  const value = useContext(ToastContext);
  if (!value) throw new Error('useToast must be used inside a ToastProvider.');
  return value;
}
