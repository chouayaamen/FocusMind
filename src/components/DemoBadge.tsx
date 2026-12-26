import { cn } from '../lib/cn';

/** Legacy internal badge kept for API compatibility; production surfaces no longer render it. */
export function DemoBadge({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full bg-[var(--warning-soft)] px-2 py-0.5 text-[10px] font-medium tracking-wide text-[var(--warning-text)] uppercase',
        className,
      )}
    >
      Demo
    </span>
  );
}
