import type { HTMLAttributes } from 'react';
import { Alert } from './ui/alert';
import { cn } from '../lib/cn';
import { copy } from '../i18n';

/**
 * Mandatory visual disclosure for Phase 4 demo/sample content.
 * Every page displaying fictional figures uses this banner (Gate 4: no fake data as real).
 */
export function DemoBanner({ className, ...props }: Omit<HTMLAttributes<HTMLDivElement>, 'role'>) {
  return (
    <Alert
      variant="demo"
      title={copy.demo.bannerTitle}
      className={cn(className)}
      {...props}
      data-testid="demo-banner"
    >
      <p>{copy.demo.bannerBody}</p>
      <p className="mt-1 text-xs opacity-90">{copy.demo.previewNote}</p>
    </Alert>
  );
}
