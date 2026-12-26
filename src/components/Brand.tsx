import { useId } from 'react';
import { cn } from '../lib/cn';

export function LogoMark({ className }: { className?: string }) {
  const gradientId = useId().replace(/:/g, '');
  return (
    <svg viewBox="0 0 32 32" className={cn('h-8 w-8 shrink-0', className)} aria-hidden="true">
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8B78FF" />
          <stop offset="1" stopColor="#54D6DF" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="28" height="28" rx="8" fill={`url(#${gradientId})`} />
      <circle cx="16" cy="16" r="8" fill="none" stroke="#0B1020" strokeWidth="2" opacity="0.7" />
      <path d="M16 11.5l1.3 3.2 3.2 1.3-3.2 1.3-1.3 3.2-1.3-3.2-3.2-1.3 3.2-1.3z" fill="#0B1020" />
    </svg>
  );
}

export function Logo({
  className,
  markClassName,
  showAi = true,
}: {
  className?: string;
  markClassName?: string;
  showAi?: boolean;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-2.5 font-semibold tracking-[-0.01em] text-[var(--text)]',
        className,
      )}
    >
      <LogoMark className={markClassName} />
      <span className="inline-flex items-center gap-1.5">
        FocusMind
        {showAi ? (
          <span className="rounded-full bg-[var(--primary-soft)] px-1.5 py-0.5 text-[10px] font-bold tracking-[0.06em] text-[var(--primary-text)]">
            AI
          </span>
        ) : null}
      </span>
    </span>
  );
}
