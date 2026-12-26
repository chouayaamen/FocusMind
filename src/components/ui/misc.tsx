import { useId, useState, type ReactNode } from 'react';
import { Check, ChevronDown, Lock, Monitor, Moon, ShieldCheck, Sun } from 'lucide-react';
import { cn } from '../../lib/cn';
import { useTheme } from '../../app/providers/theme-context';
import type { ThemePreference } from '../../app/providers/theme-context';

export interface AccordionItem {
  id: string;
  question: string;
  answer: ReactNode;
}

export function Accordion({
  items,
  defaultOpenId,
}: {
  items: readonly AccordionItem[];
  defaultOpenId?: string | null;
}) {
  const [openId, setOpenId] = useState<string | null>(defaultOpenId ?? null);
  const baseId = useId();
  return (
    <div className="divide-y divide-[var(--border)] overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
      {items.map((item) => {
        const open = openId === item.id;
        const buttonId = `${baseId}-${item.id}-button`;
        const panelId = `${baseId}-${item.id}-panel`;
        return (
          <div key={item.id}>
            <h3 className="m-0">
              <button
                id={buttonId}
                type="button"
                aria-expanded={open}
                aria-controls={panelId}
                onClick={() => setOpenId(open ? null : item.id)}
                className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-[15px] font-medium text-[var(--text)] transition-colors hover:bg-[var(--surface-hover)]"
              >
                <span>{item.question}</span>
                <ChevronDown
                  className={cn(
                    'h-4 w-4 shrink-0 text-[var(--text-subtle)] transition-transform',
                    open ? 'rotate-180' : null,
                  )}
                  aria-hidden="true"
                />
              </button>
            </h3>
            {open ? (
              <div
                id={panelId}
                role="region"
                aria-labelledby={buttonId}
                className="px-5 pb-4 text-sm leading-relaxed text-[var(--text-muted)]"
              >
                {item.answer}
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

export function ProgressBar({
  value,
  label,
  className,
  valueText,
}: {
  value: number | null;
  label: string;
  className?: string;
  valueText?: string;
}) {
  const safe = value === null ? 0 : Math.max(0, Math.min(100, value));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(safe)}
      aria-valuetext={valueText ?? (value === null ? 'Not available' : `${Math.round(safe)}%`)}
      className={cn('h-2 w-full overflow-hidden rounded-full bg-[var(--surface-hover)]', className)}
    >
      <div
        className="h-full rounded-full bg-gradient-to-r from-[var(--primary)] to-[var(--accent)] transition-[width] duration-500"
        style={{ width: `${safe}%` }}
      />
    </div>
  );
}

export function ScoreRing({
  value,
  size = 112,
  label,
  caption,
}: {
  value: number | null;
  size?: number;
  label?: string;
  caption?: string;
}) {
  const stroke = Math.max(7, Math.round(size * 0.085));
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const safe = value === null ? 0 : Math.max(0, Math.min(100, value));
  const offset = circumference - (safe / 100) * circumference;
  const gradientId = useId().replace(/:/g, '');
  return (
    <div className="inline-flex flex-col items-center gap-1.5">
      <div
        className="relative inline-flex items-center justify-center"
        style={{ width: size, height: size }}
      >
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          role="img"
          aria-label={
            label ?? (value === null ? 'Score not available' : `Score ${value} out of 100`)
          }
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="var(--primary)" />
              <stop offset="1" stopColor="var(--accent)" />
            </linearGradient>
          </defs>
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="var(--surface-hover)"
            strokeWidth={stroke}
          />
          {value !== null ? (
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={`url(#${gradientId})`}
              strokeWidth={stroke}
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={offset}
              transform={`rotate(-90 ${size / 2} ${size / 2})`}
            />
          ) : null}
        </svg>
        <span className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-mono text-[clamp(18px,28%,34px)] leading-none font-semibold text-[var(--text)]">
            {value === null ? '—' : value}
          </span>
          {value !== null ? (
            <span className="mt-0.5 text-[10px] text-[var(--text-subtle)]">/ 100</span>
          ) : null}
        </span>
      </div>
      {caption ? <span className="text-xs text-[var(--text-subtle)]">{caption}</span> : null}
    </div>
  );
}

export function PrivacyChip({ active, className }: { active?: boolean; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium',
        active
          ? 'bg-[var(--success-soft)] text-[var(--success-text)]'
          : 'bg-[var(--surface-hover)] text-[var(--text-muted)]',
        className,
      )}
    >
      {active ? (
        <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
      ) : (
        <Lock className="h-3.5 w-3.5" aria-hidden="true" />
      )}
      {active ? 'Processed on this device' : 'Processed locally'}
    </span>
  );
}

const THEME_ORDER: readonly ThemePreference[] = ['system', 'light', 'dark'];

export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const { theme, setTheme } = useTheme();
  const next = THEME_ORDER[(THEME_ORDER.indexOf(theme) + 1) % THEME_ORDER.length]!;
  const label = `Switch theme (current: ${theme})`;
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={() => setTheme(next)}
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-[10px] border border-[var(--border-strong)] bg-[var(--surface)] text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text)]',
        compact ? 'h-9 w-9' : 'h-9 px-3 text-xs font-medium',
      )}
    >
      {theme === 'dark' ? (
        <Moon className="h-4 w-4" aria-hidden="true" />
      ) : theme === 'light' ? (
        <Sun className="h-4 w-4" aria-hidden="true" />
      ) : (
        <Monitor className="h-4 w-4" aria-hidden="true" />
      )}
      {!compact ? <span className="capitalize">{theme}</span> : null}
    </button>
  );
}

export interface ThemeOptionCardProps {
  value: ThemePreference;
  current: ThemePreference;
  title: string;
  description: string;
  onSelect(next: ThemePreference): void;
}

export function ThemeOptionCard({
  value,
  current,
  title,
  description,
  onSelect,
}: ThemeOptionCardProps) {
  const active = value === current;
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={() => onSelect(value)}
      className={cn(
        'flex items-start gap-3 rounded-xl border p-3.5 text-left transition-colors',
        active
          ? 'border-[var(--primary)] bg-[var(--primary-soft)]'
          : 'border-[var(--border-strong)] bg-[var(--surface)] hover:bg-[var(--surface-hover)]',
      )}
    >
      <span
        className={cn(
          'mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border',
          active ? 'border-[var(--primary)] bg-[var(--primary)]' : 'border-[var(--border-control)]',
        )}
        aria-hidden="true"
      >
        {active ? <Check className="h-2.5 w-2.5 text-[var(--primary-foreground)]" /> : null}
      </span>
      <span>
        <span className="block text-sm font-medium text-[var(--text)]">{title}</span>
        <span className="mt-0.5 block text-xs text-[var(--text-subtle)]">{description}</span>
      </span>
    </button>
  );
}
