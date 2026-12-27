import { cn } from '../lib/cn';

export function LogoMark({ className }: { className?: string }) {
  return (
    <img
      src="/brand/logo-scribble.svg"
      alt=""
      width={32}
      height={32}
      aria-hidden="true"
      className={cn('h-8 w-8 shrink-0 rounded-[8px]', className)}
    />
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
      style={{ fontFamily: "'Fredoka', system-ui, sans-serif" }}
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
