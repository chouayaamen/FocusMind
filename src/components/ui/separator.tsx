import type { HTMLAttributes } from 'react';
import { cn } from '../../lib/cn';

export function Separator({
  className,
  orientation = 'horizontal',
  ...props
}: HTMLAttributes<HTMLDivElement> & { orientation?: 'horizontal' | 'vertical' }) {
  return (
    <div
      role="separator"
      aria-orientation={orientation}
      className={cn(
        orientation === 'horizontal' ? 'h-px w-full bg-slate-200' : 'h-full w-px bg-slate-200',
        className,
      )}
      {...props}
    />
  );
}
