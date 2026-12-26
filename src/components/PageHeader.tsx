import type { ReactNode } from 'react';

export interface PageHeaderProps {
  title: string;
  description?: string;
  actions?: ReactNode;
  eyebrow?: ReactNode;
}

export function PageHeader({ title, description, actions, eyebrow }: PageHeaderProps) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="max-w-3xl space-y-1.5">
        {eyebrow ? <div>{eyebrow}</div> : null}
        <h1 className="text-2xl font-semibold tracking-[-0.02em] text-[var(--text)] sm:text-3xl">
          {title}
        </h1>
        {description ? (
          <p className="text-sm text-[var(--text-muted)] sm:text-base">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}
