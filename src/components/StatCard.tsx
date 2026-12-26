import type { LucideIcon } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { DemoBadge } from './DemoBadge';
import { cn } from '../lib/cn';

export interface StatCardProps {
  label: string;
  value: string;
  hint?: string;
  icon?: LucideIcon;
  demo?: boolean;
  className?: string;
}

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  demo = true,
  className,
}: StatCardProps) {
  return (
    <Card className={cn('overflow-hidden', className)}>
      <CardHeader className="flex-row items-start justify-between gap-3 space-y-0 pb-2">
        <div className="min-w-0 space-y-1">
          <CardDescription className="text-[11px] font-semibold tracking-[0.07em] text-[var(--text-subtle)] uppercase">
            {label}
          </CardDescription>
          <CardTitle className="font-mono text-2xl font-semibold tracking-tight text-[var(--text)]">
            {value}
          </CardTitle>
        </div>
        <div className="flex flex-col items-end gap-2">
          {Icon ? (
            <span className="rounded-[10px] bg-[var(--primary-soft)] p-2 text-[var(--primary-text)]">
              <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
            </span>
          ) : null}
          {demo ? <DemoBadge /> : null}
        </div>
      </CardHeader>
      {hint ? (
        <CardContent className="pt-0">
          <p className="text-xs leading-relaxed text-[var(--text-subtle)]">{hint}</p>
        </CardContent>
      ) : null}
    </Card>
  );
}
