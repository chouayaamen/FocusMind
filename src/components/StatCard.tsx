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
        <div className="space-y-1">
          <CardDescription className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
            {label}
          </CardDescription>
          <CardTitle className="text-2xl font-bold tracking-tight text-slate-950">
            {value}
          </CardTitle>
        </div>
        <div className="flex flex-col items-end gap-2">
          {Icon ? (
            <span className="rounded-lg bg-blue-50 p-2 text-blue-700">
              <Icon className="h-5 w-5" aria-hidden="true" />
            </span>
          ) : null}
          {demo ? <DemoBadge /> : null}
        </div>
      </CardHeader>
      {hint ? (
        <CardContent className="pt-0">
          <p className="text-xs text-slate-500">{hint}</p>
        </CardContent>
      ) : null}
    </Card>
  );
}
