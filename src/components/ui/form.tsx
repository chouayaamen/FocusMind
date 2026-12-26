import {
  useState,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { AlertCircle, Eye, EyeOff } from 'lucide-react';
import { cn } from '../../lib/cn';

const controlBase =
  'w-full rounded-[10px] border bg-[var(--surface)] px-3 text-[15px] text-[var(--text)] placeholder:text-[var(--text-subtle)] transition-colors outline-none focus-visible:border-[var(--primary)] focus-visible:ring-3 focus-visible:ring-[color-mix(in_srgb,var(--ring)_25%,transparent)] disabled:cursor-not-allowed disabled:opacity-60';

export interface FormFieldProps {
  id: string;
  label: string;
  hint?: string;
  error?: string | null;
  required?: boolean;
  optionalLabel?: string;
  className?: string;
  children: ReactNode;
}

export function FormField({
  id,
  label,
  hint,
  error,
  required,
  optionalLabel,
  className,
  children,
}: FormFieldProps) {
  return (
    <div className={cn('space-y-1.5', className)}>
      <label
        htmlFor={id}
        className="flex items-center justify-between gap-2 text-sm font-medium text-[var(--text)]"
      >
        <span>
          {label}
          {required ? <span className="ml-0.5 text-[var(--danger-text)]">*</span> : null}
        </span>
        {optionalLabel ? (
          <span className="text-xs font-normal text-[var(--text-subtle)]">{optionalLabel}</span>
        ) : null}
      </label>
      {children}
      {hint && !error ? (
        <p id={`${id}-hint`} className="text-xs text-[var(--text-subtle)]">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p
          id={`${id}-error`}
          role="alert"
          className="flex items-start gap-1.5 text-[13px] text-[var(--danger-text)]"
        >
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </p>
      ) : null}
    </div>
  );
}

function describedBy(id: string, hint?: string, error?: string | null): string | undefined {
  if (error) return `${id}-error`;
  if (hint) return `${id}-hint`;
  return undefined;
}

export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> {
  id: string;
  label: string;
  hint?: string;
  error?: string | null;
  optionalLabel?: string;
  leadingIcon?: ReactNode;
}

export function Input({
  id,
  label,
  hint,
  error,
  optionalLabel,
  leadingIcon,
  className,
  required,
  ...props
}: InputProps) {
  return (
    <FormField
      id={id}
      label={label}
      hint={hint}
      error={error}
      required={required}
      optionalLabel={optionalLabel}
    >
      <div className="relative">
        {leadingIcon ? (
          <span
            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[var(--text-subtle)]"
            aria-hidden="true"
          >
            {leadingIcon}
          </span>
        ) : null}
        <input
          id={id}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={describedBy(id, hint, error)}
          className={cn(
            controlBase,
            'h-11',
            leadingIcon ? 'pl-10' : null,
            error ? 'border-[var(--danger)]' : 'border-[var(--border-control)]',
            className,
          )}
          {...props}
        />
      </div>
    </FormField>
  );
}

export interface PasswordInputProps extends Omit<InputProps, 'type' | 'leadingIcon'> {
  showLabel?: string;
  hideLabel?: string;
}

export function PasswordInput({
  id,
  label,
  hint,
  error,
  optionalLabel,
  required,
  className,
  showLabel = 'Show password',
  hideLabel = 'Hide password',
  ...props
}: PasswordInputProps) {
  const [visible, setVisible] = useState(false);
  return (
    <FormField
      id={id}
      label={label}
      hint={hint}
      error={error}
      required={required}
      optionalLabel={optionalLabel}
    >
      <div className="relative">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={describedBy(id, hint, error)}
          className={cn(
            controlBase,
            'h-11 pr-11',
            error ? 'border-[var(--danger)]' : 'border-[var(--border-control)]',
            className,
          )}
          {...props}
        />
        <button
          type="button"
          onClick={() => setVisible((current) => !current)}
          aria-label={visible ? hideLabel : showLabel}
          aria-pressed={visible}
          className="absolute top-1/2 right-1.5 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--text-subtle)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text)]"
        >
          {visible ? (
            <EyeOff className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Eye className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </div>
    </FormField>
  );
}

export interface TextareaProps extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'id'> {
  id: string;
  label: string;
  hint?: string;
  error?: string | null;
}

export function Textarea({ id, label, hint, error, className, required, ...props }: TextareaProps) {
  return (
    <FormField id={id} label={label} hint={hint} error={error} required={required}>
      <textarea
        id={id}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={describedBy(id, hint, error)}
        className={cn(
          controlBase,
          'min-h-24 py-2.5',
          error ? 'border-[var(--danger)]' : 'border-[var(--border-control)]',
          className,
        )}
        {...props}
      />
    </FormField>
  );
}

export interface SelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'id'> {
  id: string;
  label: string;
  hint?: string;
  error?: string | null;
  options: ReadonlyArray<{ value: string; label: string }>;
}

export function Select({
  id,
  label,
  hint,
  error,
  options,
  className,
  required,
  ...props
}: SelectProps) {
  return (
    <FormField id={id} label={label} hint={hint} error={error} required={required}>
      <select
        id={id}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={describedBy(id, hint, error)}
        className={cn(controlBase, 'h-11 border-[var(--border-control)]', className)}
        {...props}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </FormField>
  );
}

export interface CheckboxProps {
  id: string;
  label: ReactNode;
  checked: boolean;
  onChange(next: boolean): void;
  error?: string | null;
  disabled?: boolean;
}

export function Checkbox({ id, label, checked, onChange, error, disabled }: CheckboxProps) {
  return (
    <div className="space-y-1">
      <label
        htmlFor={id}
        className="flex cursor-pointer items-start gap-2.5 text-sm text-[var(--text-muted)] select-none"
      >
        <input
          id={id}
          type="checkbox"
          checked={checked}
          disabled={disabled}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={(event) => onChange(event.target.checked)}
          style={{ accentColor: 'var(--primary)' }}
          className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer rounded-[5px] border border-[var(--border-control)] disabled:cursor-not-allowed disabled:opacity-60"
        />
        <span className="leading-5">{label}</span>
      </label>
      {error ? (
        <p id={`${id}-error`} role="alert" className="pl-7 text-[13px] text-[var(--danger-text)]">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export interface SwitchProps {
  id: string;
  label: string;
  description?: string;
  checked: boolean;
  onChange(next: boolean): void;
  disabled?: boolean;
}

export function Switch({ id, label, description, checked, onChange, disabled }: SwitchProps) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <label htmlFor={id} className="text-sm font-medium text-[var(--text)]">
          {label}
        </label>
        {description ? (
          <p className="mt-0.5 text-xs text-[var(--text-subtle)]">{description}</p>
        ) : null}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          'relative inline-flex h-6 w-10 shrink-0 items-center rounded-full border transition-colors disabled:cursor-not-allowed disabled:opacity-60',
          checked
            ? 'border-[var(--primary)] bg-[var(--primary)]'
            : 'border-[var(--border-control)] bg-[var(--surface-hover)]',
        )}
      >
        <span
          className={cn(
            'inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform',
            checked ? 'translate-x-[19px]' : 'translate-x-[3px]',
          )}
        />
      </button>
    </div>
  );
}

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  icon?: ReactNode;
}

export interface SegmentedControlProps<T extends string> {
  ariaLabel: string;
  options: ReadonlyArray<SegmentedOption<T>>;
  value: T;
  onChange(next: T): void;
  size?: 'sm' | 'md';
  className?: string;
}

export function SegmentedControl<T extends string>({
  ariaLabel,
  options,
  value,
  onChange,
  size = 'md',
  className,
}: SegmentedControlProps<T>) {
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={cn(
        'inline-flex flex-wrap items-center gap-1 rounded-[10px] bg-[var(--surface-hover)] p-1',
        className,
      )}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(option.value)}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-lg font-medium transition-colors',
              size === 'sm' ? 'h-7 px-2.5 text-xs' : 'h-8 px-3 text-[13px]',
              active
                ? 'bg-[var(--surface)] text-[var(--text)] shadow-[var(--shadow-sm)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text)]',
            )}
          >
            {option.icon}
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export interface RadioCardProps {
  name: string;
  value: string;
  checked: boolean;
  onChange(value: string): void;
  title: string;
  description?: string;
  icon?: ReactNode;
}

export function RadioCard({
  name,
  value,
  checked,
  onChange,
  title,
  description,
  icon,
}: RadioCardProps) {
  return (
    <label
      className={cn(
        'flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-colors',
        checked
          ? 'border-[var(--primary)] bg-[var(--primary-soft)]'
          : 'border-[var(--border-strong)] bg-[var(--surface)] hover:bg-[var(--surface-hover)]',
      )}
    >
      <input
        type="radio"
        name={name}
        value={value}
        checked={checked}
        onChange={() => onChange(value)}
        className="sr-only"
      />
      <span
        className={cn(
          'mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border',
          checked
            ? 'border-[var(--primary)] bg-[var(--primary)]'
            : 'border-[var(--border-control)]',
        )}
        aria-hidden="true"
      >
        {checked ? (
          <span className="h-1.5 w-1.5 rounded-full bg-[var(--primary-foreground)]" />
        ) : null}
      </span>
      {icon ? <span className="text-[var(--primary-text)]">{icon}</span> : null}
      <span className="min-w-0">
        <span className="block text-sm font-medium text-[var(--text)]">{title}</span>
        {description ? (
          <span className="mt-0.5 block text-xs leading-relaxed text-[var(--text-subtle)]">
            {description}
          </span>
        ) : null}
      </span>
    </label>
  );
}
